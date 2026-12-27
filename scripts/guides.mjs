import { build } from 'vite'
import { readFileSync, writeFileSync } from 'node:fs'

// Bundle the same simulation for the standalone encyclopedia, without Pixi or a server.
const result = await build({
  configFile: false,
  build: { lib: { entry: 'guides/guide.ts', formats: ['iife'], name: 'SlopboundGuide' }, write: false },
})
const script = (Array.isArray(result) ? result[0] : result).output[0].code
const embed = path => readFileSync(path).toString('base64')
const guide = readFileSync('guides/guide.html.in', 'utf8')
  .replace('GUIDE_SCRIPT', () => script.replaceAll('</script>', '<\\/script>'))
  .replace('FONTDATA', embed('node_modules/@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2'))
const license = readFileSync('node_modules/@fontsource/lilita-one/LICENSE', 'utf8')
writeFileSync('guides/MobileGuide.html', guide + '\n<!--\n' + license.replaceAll('-->', '-- >') + '\n-->\n')
