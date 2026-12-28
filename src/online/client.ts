import { RECONNECT_MS, type Command, type Join, type Move, type ServerMessage, type Update } from './protocol'

function seat(code: string, token?: string) {
  const key = 'slopbound.seat.' + code
  try {
    if (token === undefined) return sessionStorage.getItem(key)
    if (token) sessionStorage.setItem(key, token)
    else sessionStorage.removeItem(key)
  } catch {
    /* A live tab can still reconnect without browser storage. */
  }
}

export class RoomClient {
  private socket?: WebSocket
  private token?: string
  private code = ''
  private retryUntil = 0
  private retry?: number
  private heartbeat?: number
  private timeout?: number
  connected = false
  readonly receive: (message: Update | Move) => void
  readonly status: (message: string, lost: boolean) => void

  constructor(receive: RoomClient['receive'], status: RoomClient['status']) {
    this.receive = receive
    this.status = status
    window.addEventListener('offline', () => this.socket?.close())
    window.addEventListener('online', () => {
      if (this.retry) this.resume()
    })
    window.addEventListener('pagehide', () => this.socket?.close())
    window.addEventListener('pageshow', event => {
      if (event.persisted && this.token) this.resume()
    })
  }

  restore(code: string) {
    const token = seat(code)
    if (!token) return false
    this.code = code
    this.token = token
    this.resume()
    return true
  }

  join(code: string, request: Join) {
    this.stop()
    this.status(this.token ? 'Reconnecting…' : 'Joining room…', false)
    const url = new URL('/api/rooms/' + code, location.href)
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
    const ws = (this.socket = new WebSocket(url))
    this.timeout = window.setTimeout(() => ws.close(), 8000)
    ws.onopen = () => {
      if (ws === this.socket) ws.send(JSON.stringify(request))
    }
    ws.onmessage = event => {
      if (ws !== this.socket) return
      clearTimeout(this.timeout)
      if (event.data === 'pong') return
      const message: ServerMessage = JSON.parse(event.data)
      if (message.type === 'error') {
        this.fail(message.message)
        return
      }
      if (message.type === 'state' && message.token) {
        this.code = message.room.code
        this.token = message.token
        seat(this.code, this.token)
        this.connected = true
        this.retryUntil = 0
        this.heartbeat = window.setInterval(() => {
          if (ws.readyState !== WebSocket.OPEN) return
          ws.send('ping')
          this.timeout = window.setTimeout(() => ws.close(), 8000)
        }, 15_000)
      }
      this.receive(message)
    }
    ws.onclose = event => {
      if (ws !== this.socket) return
      this.stop()
      if (event.code === 4000 || event.code === 4001) return this.fail(event.reason)
      if (!this.token) return this.fail('Could not connect to the room. Try again.')
      this.retryUntil ||= Date.now() + RECONNECT_MS
      if (Date.now() >= this.retryUntil) return this.fail('Connection lost. Rejoin the room to play again.')
      this.status('Reconnecting…', false)
      this.retry = window.setTimeout(() => this.resume(), 1200)
    }
  }

  private resume() {
    if (this.token) this.join(this.code, { type: 'resume', token: this.token })
  }

  send(command: Command) {
    if (this.connected && this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(command))
  }

  private stop() {
    clearTimeout(this.retry)
    clearTimeout(this.timeout)
    clearInterval(this.heartbeat)
    this.retry = undefined
    this.connected = false
    this.socket?.close()
    this.socket = undefined
  }

  private fail(message: string) {
    this.leave()
    this.status(message, true)
  }

  leave() {
    this.send({ type: 'leave' })
    this.stop()
    if (this.code) seat(this.code, '')
    this.token = undefined
    this.code = ''
    this.retryUntil = 0
  }
}
