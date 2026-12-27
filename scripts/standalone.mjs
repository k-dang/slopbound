import { build } from 'vite'
import { readFileSync, writeFileSync } from 'node:fs'

// Keep library and font notices with the game even when just the HTML file is shared.
const notices = [
  'dist/.vite/license.md',
  'node_modules/@fontsource/lilita-one/LICENSE',
  'node_modules/@fontsource-variable/nunito/LICENSE',
].map(file => readFileSync(file, 'utf8')).join('\n\n')
const html = readFileSync('dist/index.html', 'utf8') + '\n<!--\n' + notices.replaceAll('-->', '-- >') + '\n-->\n'
writeFileSync('dist/index.html', html)
writeFileSync('Slopbound.html', html)


// Bundle the same simulation for the standalone encyclopedia, without Pixi or a server.
const result = await build({
  configFile: false,
  build: { lib: { entry: 'src/guide.ts', formats: ['iife'], name: 'SlopboundGuide' }, write: false },
})
const script = (Array.isArray(result) ? result[0] : result).output[0].code
const embed = path => readFileSync(path).toString('base64')
const guide = readFileSync('art/guide.html.in', 'utf8')
  .replace('GUIDE_SCRIPT', () => script.replaceAll('</script>', '<\\/script>'))
  .replace('FONTDATA', embed('node_modules/@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2'))
const license = readFileSync('node_modules/@fontsource/lilita-one/LICENSE', 'utf8')
writeFileSync('art/MobileGuide.html', guide + '\n<!--\n' + license.replaceAll('-->', '-- >') + '\n-->\n')
