import { readFileSync, writeFileSync } from 'node:fs'

// Keep library and font notices with the game even when just the HTML file is shared.
const notices = [
  'dist/.vite/license.md',
  'node_modules/@fontsource/lilita-one/LICENSE',
  'node_modules/@fontsource-variable/nunito/LICENSE',
].map(file => readFileSync(file, 'utf8')).join('\n\n')
const html = readFileSync('dist/index.html', 'utf8') + '\n<!--\n' + notices.replaceAll('-->', '-- >') + '\n-->\n'
writeFileSync('dist/index.html', html)
