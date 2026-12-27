import { bindings, defineConfig, exports } from 'cf/config'

export default defineConfig({
  worker: {
    name: 'slopbound',
    compatibilityDate: '2026-12-01',
    entrypoint: 'worker/index.ts',
    env: {
      ROOMS: bindings.durableObject({ worker: 'slopbound', exportName: 'Room' }),
      DIRECTORY: bindings.durableObject({ worker: 'slopbound', exportName: 'RoomDirectory' }),
    },
    exports: {
      Room: exports.durableObject({ storage: 'sqlite' }),
      RoomDirectory: exports.durableObject({ storage: 'sqlite' }),
    },
  },
})
