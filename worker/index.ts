import { DurableObject } from 'cloudflare:workers'
import { command, disconnect, expire, join, listing, nextDeadline, type RoomData } from '../src/online/room'
import {
  alphabet,
  CODE_LENGTH,
  type Command,
  type Join,
  type Listing,
  type ServerMessage,
  type Update,
} from '../src/online/protocol'

type Env = { ROOMS: DurableObjectNamespace<Room>; DIRECTORY: DurableObjectNamespace<RoomDirectory> }
type Attachment = { code: string; create: boolean; token?: string; expires: number }
const refresh = 120_000

export default {
  fetch(request, env) {
    const url = new URL(request.url)
    if (request.method === 'GET' && url.pathname === '/api/rooms') {
      return env.DIRECTORY.getByName('public').fetch(request)
    }
    const match = /^\/api\/rooms\/([A-Z2-9]+|new)$/.exec(url.pathname)
    if (!match || request.headers.get('Upgrade')?.toLowerCase() !== 'websocket')
      return new Response(null, { status: 404 })
    if (request.headers.get('Origin') !== url.origin) return new Response(null, { status: 403 })
    const code =
      match[1] === 'new'
        ? Array.from(
            crypto.getRandomValues(new Uint8Array(CODE_LENGTH)),
            byte => alphabet[byte % alphabet.length],
          ).join('')
        : match[1]
    if (code.length !== CODE_LENGTH) return new Response(null, { status: 400 })
    return env.ROOMS.getByName(code).fetch(request)
  },
} satisfies ExportedHandler<Env>

// A listing is a lease. If a room disappears without a final update it stops being discoverable.
export class RoomDirectory extends DurableObject<Env> {
  publish(code: string, room?: Listing) {
    if (room) this.ctx.storage.kv.put(code, { room, expires: Date.now() + refresh * 2 })
    else this.ctx.storage.kv.delete(code)
  }

  fetch() {
    const rooms: Listing[] = []
    const now = Date.now()
    for (const [code, entry] of this.ctx.storage.kv.list<{ room: Listing; expires: number }>()) {
      if (entry.expires <= now) this.ctx.storage.kv.delete(code)
      else rooms.push(entry.room)
    }
    return Response.json(rooms, { headers: { 'Cache-Control': 'no-store' } })
  }
}

const attachment = (ws: WebSocket): Attachment => ws.deserializeAttachment()
const send = (ws: WebSocket, message: ServerMessage) => ws.send(JSON.stringify(message))

export class Room extends DurableObject<Env> {
  private data = this.ctx.storage.kv.get<RoomData>('room')
  private movementTimer: number | null = null
  private published = this.ctx.storage.kv.get<{ value: string; until: number }>('published')

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    if (this.data) this.data.lastActivity ??= Date.now()
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))
  }

  fetch(request: Request) {
    const { 0: client, 1: server } = new WebSocketPair()
    const create = new URL(request.url).pathname.endsWith('/new')
    this.ctx.acceptWebSocket(server)
    server.serializeAttachment({ code: this.ctx.id.name!, create, expires: Date.now() + 10_000 } satisfies Attachment)
    this.schedule()
    return new Response(null, { status: 101, webSocket: client })
  }

  private schedule() {
    const pending = this.ctx
      .getWebSockets()
      .filter(ws => ws.readyState === WebSocket.OPEN)
      .map(attachment)
      .filter(a => !a.token)
    const at = Math.min(
      this.published?.until ?? Infinity,
      this.data ? nextDeadline(this.data) : Infinity,
      ...pending.map(a => a.expires),
    )
    if (Number.isFinite(at)) void this.ctx.storage.setAlarm(at)
    else void this.ctx.storage.deleteAlarm()
  }

  private checkpointMovement() {
    // Keep the room awake until the write. More steps update data without extending the window.
    this.movementTimer ??= setTimeout(() => {
      this.movementTimer = null
      this.ctx.storage.kv.put('room', this.data!)
    }, 1000)
  }

  private save() {
    clearTimeout(this.movementTimer)
    this.movementTimer = null
    const { kv } = this.ctx.storage
    const data = this.data!
    if (data.tokens.length) kv.put('room', data)
    else {
      kv.delete('room')
      this.data = undefined
    }
    const entry = listing(data.view)
    const value = JSON.stringify(entry)
    if (this.published?.value !== value || (this.published && this.published.until <= Date.now())) {
      this.ctx.waitUntil(this.env.DIRECTORY.getByName('public').publish(data.view.code, entry))
      if (entry) {
        this.published = { value, until: Date.now() + refresh }
        kv.put('published', this.published)
      } else {
        this.published = undefined
        kv.delete('published')
      }
    }
    this.schedule()
  }

  private update(ws: WebSocket, change: Pick<Update, 'notice' | 'replay'> = {}, welcome = false) {
    const token = attachment(ws).token
    if (!token || !this.data) return
    const you = this.data.tokens.indexOf(token)
    if (you < 0) return
    send(ws, {
      type: 'state',
      room: this.data.view,
      you,
      now: Date.now(),
      token: welcome ? token : undefined,
      ...change,
    })
  }

  private broadcast(change: Pick<Update, 'notice' | 'replay'> = {}, welcome?: WebSocket) {
    this.save()
    for (const ws of this.ctx.getWebSockets()) this.update(ws, change, ws === welcome)
  }

  private advance(now: number) {
    const data = this.data
    if (!data) return
    const change = expire(data, now)
    if (change?.closed) {
      this.save()
      for (const ws of this.ctx.getWebSockets()) {
        if (attachment(ws).token && ws.readyState === WebSocket.OPEN) ws.close(4000, change.closed)
      }
      return
    }
    // A runtime restart can drop sockets without delivering a close event.
    const connected = this.ctx.getWebSockets().map(ws => attachment(ws).token)
    let missing = false
    data.tokens.forEach((token, i) => {
      if (!data.view.players[i].awayUntil && !connected.includes(token)) {
        disconnect(data, i, now)
        missing = true
      }
    })
    if (change || missing) this.broadcast(change)
  }

  alarm() {
    const now = Date.now()
    for (const ws of this.ctx.getWebSockets()) {
      const a = attachment(ws)
      if (!a.token && a.expires <= now && ws.readyState === WebSocket.OPEN) ws.close(4000, 'Join timed out')
    }
    this.advance(now)
    if (this.data) this.save()
    else this.schedule()
  }

  webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    let message: Join | Command
    try {
      if (typeof raw !== 'string' || raw.length > 2048) throw Error()
      message = JSON.parse(raw)
      if (!message || typeof message.type !== 'string') throw Error()
    } catch {
      ws.close(4000, 'Invalid message')
      return
    }
    const now = Date.now()
    this.advance(now)
    // The client closes immediately after sending leave, before the Worker may receive it.
    const leaving = message.type === 'leave' && ws.readyState === WebSocket.CLOSING
    if (ws.readyState !== WebSocket.OPEN && !leaving) return
    const a = attachment(ws)
    if (!a.token) {
      if (
        (message.type !== 'join' && message.type !== 'resume') ||
        a.create !== (message.type === 'join' && !!message.settings)
      ) {
        ws.close(4000, 'Invalid join')
        return
      }
      const result = join(this.data, a.code, message, now)
      if (typeof result === 'string') {
        send(ws, { type: 'error', message: result })
        ws.close(4000, result)
        return
      }
      this.data = result.data
      for (const other of this.ctx.getWebSockets()) {
        if (attachment(other).token === result.token) {
          other.serializeAttachment({ ...a, expires: Infinity })
          other.close(4001, 'Connected in another tab')
        }
      }
      ws.serializeAttachment({ ...a, token: result.token })
      this.broadcast({}, ws)
      return
    }
    const side = this.data?.tokens.indexOf(a.token) ?? -1
    if (!this.data || side < 0 || message.type === 'join' || message.type === 'resume') {
      ws.close(4000, 'Seat unavailable')
      return
    }
    const change = command(this.data, side, message, now)
    if (typeof change === 'string') {
      this.update(ws, { notice: change })
    } else if (change.move) {
      this.checkpointMovement()
      for (const other of this.ctx.getWebSockets()) {
        if (other !== ws && attachment(other).token === this.data.tokens[1 - side]) send(other, change.move)
      }
    } else {
      if (message.type === 'leave') ws.close(1000, 'Left room')
      this.broadcast(change)
    }
  }

  webSocketClose(ws: WebSocket) {
    const now = Date.now()
    this.advance(now)
    const token = attachment(ws).token
    if (!this.data || !token) return
    const side = this.data.tokens.indexOf(token)
    if (side < 0 || this.data.view.players[side].awayUntil) return
    disconnect(this.data, side, now)
    this.broadcast()
  }

  webSocketError(ws: WebSocket) {
    this.webSocketClose(ws)
  }
}
