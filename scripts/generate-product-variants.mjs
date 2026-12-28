import { createHash } from 'node:crypto'
import { mkdir, readdir, readFile, writeFile, stat } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const publicDir = path.resolve('public')
const out = path.join(publicDir, 'images', 'product-variants')
const manifest = {}
const widths = [160, 320, 480, 800, 1280]
const folders = ['images/products', 'images/main-images', 'images/gallery']
await mkdir(out, { recursive: true })
let sourceBytes = 0, readyBytes = 0
for (const folder of folders) {
  for (const item of (await readdir(path.join(publicDir, folder), { withFileTypes: true })).sort((a,b) => a.name.localeCompare(b.name))) {
    if (!item.isFile() || !/\.(?:jpe?g|png|webp)$/i.test(item.name)) continue
    const relative = folder + '/' + item.name
    const data = await readFile(path.join(publicDir, relative))
    const hash = createHash('sha256').update(data).digest('hex').slice(0, 16)
    const meta = await sharp(data).metadata()
    const sourceWidth = [5,6,7,8].includes(meta.orientation) ? meta.height : meta.width
    if (!sourceWidth) continue
    const variants = []
    for (const width of [...new Set(widths.map(w => Math.min(w, sourceWidth)))]) {
      const file = hash + '-' + width + '.webp'
      const target = path.join(out, file)
      try { await stat(target) } catch {
        await sharp(data).rotate().resize({ width, withoutEnlargement: true }).webp({ quality: width >= 800 ? 86 : 81, effort: 4 }).toFile(target)
      }
      const output = await sharp(target).metadata()
      if (output.width !== width) throw new Error('Generated width mismatch: ' + file)
      variants.push({ width, url: '/images/product-variants/' + file })
      readyBytes += (await stat(target)).size
    }
    manifest['/' + relative] = variants
    sourceBytes += data.length
  }
}
await writeFile('src/lib/product-variants.json', JSON.stringify(manifest, null, 2) + '\n')
console.log(JSON.stringify({ photos: Object.keys(manifest).length, sourceBytes, readyBytes }))
