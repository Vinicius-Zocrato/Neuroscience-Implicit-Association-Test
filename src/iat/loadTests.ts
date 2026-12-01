import { parseTest, type LoadResult } from './validate'

// Vite finds every tests/<id>/test.json and every image at build time.
// Adding a test = adding a folder. Folders starting with "_" (like _template) are ignored.
const testFiles = import.meta.glob('/tests/*/test.json', { eager: true, import: 'default' })
const imageFiles = import.meta.glob('/{tests/*/images,images}/**/*.{png,jpg,jpeg,gif,webp,svg,avif}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>

function resolverFor(id: string) {
  return (path: string): string | undefined => {
    if (/^(https?:|data:)/.test(path)) return path
    const clean = path.replace(/^\.\//, '')
    // "/images/x.png" → top-level images folder, "images/x.png" → tests/<id>/images/x.png
    const key = clean.startsWith('/') ? clean : `/tests/${id}/${clean}`
    return imageFiles[key]
  }
}

export function loadTests(): LoadResult[] {
  return Object.entries(testFiles)
    .map(([path, raw]) => {
      const id = path.split('/')[2]
      return { id, raw }
    })
    .filter(({ id }) => !id.startsWith('_'))
    .map(({ id, raw }) => parseTest(id, raw, resolverFor(id)))
    .sort((a, b) => {
      const oa = a.ok ? a.test.order : 999
      const ob = b.ok ? b.test.order : 999
      return oa - ob
    })
}
