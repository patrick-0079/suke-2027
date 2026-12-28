import { execFileSync } from 'node:child_process'

// Package only public project files from the same Git tree as the website.
// Never walk the working folder or include local credentials, saves or QA output.
export function sourceArchive(commit) {
  const fixed = new Set([
    '.gitattributes',
    '.github/workflows/deploy.yml',
    '.gitignore',
    '.node-version',
    'LICENSE',
    'README.md',
    'package.json',
    'package-lock.json',
    'tsconfig.json',
    'wrangler.jsonc',
    'assets/制作说明.md',
    'assets/小苏建模参考.png',
    'assets/树洞邮局.jpg',
    'assets/窗边来信.png',
    'assets/travel.mp3',
    'assets/finale.mp3',
  ])
  const tree = execFileSync('git', ['ls-tree', '-rz', '--full-tree', commit], { encoding: 'utf8' })
  const files = []
  for (const row of tree.split('\0')) {
    const match = /^100644 blob [a-f0-9]+\t(.+)$/.exec(row)
    if (!match) continue
    const name = match[1]
    if (
      fixed.has(name) ||
      /^src\/[\w-]+\.(ts|html|css)$/.test(name) ||
      /^scripts\/[\w一-龥-]+\.(mjs|css|html|py|txt)$/.test(name) ||
      /^tests\/(?:legacy\/)?[\w-]+\.mjs$/.test(name)
    )
      files.push(name)
  }
  for (const file of ['LICENSE', 'package.json', 'src/main.ts', 'scripts/build.mjs', 'scripts/source.mjs']) {
    if (!files.includes(file)) throw Error('Missing public source: ' + file)
  }
  execFileSync('git', ['diff', '--quiet', commit, '--', ...files])
  return execFileSync('git', ['archive', '--format=zip', '--prefix=suke-2027/', commit, '--', ...files], {
    maxBuffer: 24 * 1024 * 1024,
  })
}
