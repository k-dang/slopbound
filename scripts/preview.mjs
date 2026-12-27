const game = Bun.file('dist/index.html')
if (!await game.exists()) throw new Error('Run bun run build before previewing the game.')

const server = Bun.serve({
  hostname: '127.0.0.1',
  development: false,
  routes: {
    '/': () => new Response(game),
    '/index.html': () => new Response(game),
  },
})
console.log('Preview at ' + server.url)
