import fs from 'node:fs/promises'
import sharp from 'sharp'
const [dir, filter, width, columns, filename] = process.argv.slice(2)
const files = (await fs.readdir('tmp/qa/' + dir)).filter(
  (f) => f.match(new RegExp(filter)) && f.match(/\.(jpg|png)$/) && !f.startsWith('_'),
)
const w = Number(width || 352),
  h = Math.round((w * 9) / 16),
  n = Number(columns || 3),
  list = []
for (let i = 0; i < files.length; i++)
  list.push({
    input: await sharp('tmp/qa/' + dir + '/' + files[i])
      .resize(w - 2, h - 2, { fit: 'contain', background: '#181c27' })
      .png()
      .toBuffer(),
    left: (i % n) * w,
    top: Math.floor(i / n) * h,
  })
if (list.length)
  await sharp({
    create: { width: w * n, height: h * Math.ceil(list.length / n), channels: 3, background: '#272e46' },
  })
    .composite(list)
    .jpeg({ quality: 92 })
    .toFile('tmp/qa/' + (filename || '_' + dir.replace(/[\\/]+/g, '-')) + '.jpg')
console.log(files.join(', '))
