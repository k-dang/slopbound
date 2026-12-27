import { rm } from 'node:fs/promises'

process.chdir(import.meta.dir + '/..')
const guide = process.argv.includes('--guide')
const entry = guide ? 'guides/guide.html' : 'index.html'
const destination = guide ? 'guides/MobileGuide.html' : 'dist/index.html'
const { outputs, metafile } = await Bun.build({
  entrypoints: [entry],
  target: 'browser',
  compile: true,
  minify: true,
  metafile: true,
})

// Carry the bundled libraries' and fonts' notices with each offline file.
const packages = new Set()
for (const path of Object.keys(metafile.inputs)) {
  const name = path.match(/^node_modules\/((?:@[^/]+\/)?[^/]+)/)?.[1]
  if (name) packages.add(name)
}
const notices = []
for (const name of [...packages].sort()) {
  const file = 'node_modules/' + name + '/LICENSE'
  const license = Bun.file(file)
  const text = await license.exists() ? await license.text() : await Bun.file(file + '.md').text()
  notices.push(name + '\n' + text)
}

if (!guide) await rm('dist', { recursive: true, force: true })
await Bun.write(destination, new Blob([outputs[0], '\n<!--\n', notices.join('\n\n').replaceAll('-->', '-- >'), '\n-->\n']))
console.log('Built ' + destination)
