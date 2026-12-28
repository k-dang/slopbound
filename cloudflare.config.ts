import { bindings, defineConfig, exports } from 'cf/config'

const name = 'slopbound'

export default defineConfig({
  worker: {
    name,
    // Room codes appear in request paths. Keep error logs without recording every request.
    observability: { logs: { enabled: true, invocationLogs: false }, redactQueryString: true },
    compatibilityDate: '2026-12-01',
    entrypoint: 'worker/index.ts',
    env: {
      ROOMS: bindings.durableObject({ worker: name, exportName: 'Room' }),
      DIRECTORY: bindings.durableObject({ worker: name, exportName: 'RoomDirectory' }),
    },
    exports: {
      Room: exports.durableObject({ storage: 'sqlite' }),
      RoomDirectory: exports.durableObject({ storage: 'sqlite' }),
    },
  },
})
