import fs from 'node:fs/promises'
import { resolve } from 'node:path'

const [oldFile, newFile] = [
  'artifacts/实机截图/00-角色模型.png',
  process.argv.includes('--preview') ? 'tmp/qa/models.png' : 'release/实机截图/00-角色模型.png',
]
const image = async (path) => 'data:image/png;base64,' + (await fs.readFile(path)).toString('base64')
const template = await fs.readFile('scripts/compare.html', 'utf8')
const target = 'output/正式版角色对照.html'
await fs.mkdir('output', { recursive: true })
await fs.writeFile(
  target,
  template.replace('OLD_IMAGE', await image(oldFile)).replace('NEW_IMAGE', await image(newFile)),
)
console.log(resolve(target))
