import { readFileSync, writeFileSync } from 'node:fs'
import { cloudflare } from '@cloudflare/vite-plugin'
import { defineConfig, type Plugin, lazyPlugins } from 'vite-plus'
import { viteSingleFile } from 'vite-plugin-singlefile'

// Keep the library and font licenses with the page, even when shared as a single file.
function notices(guide: boolean): Plugin {
  return {
    name: 'slopbound-notices',
    enforce: 'post',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const page = bundle[guide ? 'guides/guide.html' : 'index.html']
        if (!page) return // Worker bundle
        const license = bundle['.vite/license.md']
        if (page.type !== 'asset' || license.type !== 'asset') throw Error('Missing page or license')
        // Vite tracks the guide's direct font import, but misses fonts referenced through the game's CSS.
        const fonts = guide ? [] : ['@fontsource/lilita-one', '@fontsource-variable/nunito']
        const text = [license.source, ...fonts.map(font => readFileSync('node_modules/' + font + '/LICENSE', 'utf8'))]
        page.source += '\n<!--\n' + text.join('\n\n').replaceAll('-->', '-- >') + '\n-->\n'
        delete bundle['.vite/license.md']
        if (guide) writeFileSync('guides/MobileGuide.html', page.source)
      },
    },
  }
}

export default defineConfig(({ mode }) => {
  const guide = mode === 'guide'
  const online = !['offline', 'guide', 'test'].includes(mode)
  return {
    test: { dir: 'src' },
    fmt: { singleQuote: true, semi: false, arrowParens: 'avoid', printWidth: 120 },
    lint: {
      rules: {
        'vite-plus/prefer-vite-plus-imports': 'error',
        'vite-plus/vitest-matcher-types': 'error',
      },
      jsPlugins: [{ name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' }],
      options: { typeAware: true, typeCheck: true },
    },
    define: { ONLINE: JSON.stringify(online) },
    plugins: lazyPlugins(() => [
      online ? cloudflare({ persistState: mode !== 'e2e', remoteBindings: false }) : viteSingleFile(),
      notices(guide),
    ]),
    build: {
      license: true,
      write: !guide,
      rolldownOptions: guide ? { input: 'guides/guide.html' } : {},
    },
  }
})
