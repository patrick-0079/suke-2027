"""Package the checked, offline player files and test a fresh extraction."""
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile
import zipfile


project = Path(__file__).resolve().parents[1]
assets = project / 'release'
report = json.loads((assets / '验收数据.json').read_text(encoding='utf8'))
title = '今晚换我们画月亮'
destination = project / (title + '-Web单机版-v1.0.2.zip')


def require(ok, reason):
    if not ok:
        raise RuntimeError(reason)


def sha(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()


require(report['sha256'] == sha(assets / report['game']), 'The game changed after acceptance.')
require(report['version'] == '1.0.2', 'Unexpected game version.')
require(report['video']['sha256'] == sha(assets / (title + '-实机短片.mp4')), 'Video changed.')
require(len(report['tests']) == 2 and all(
    result['ok'] and result['release'] == report['sha256']
    for result in report['tests']
), 'Finish test:all, test:compat and report before packaging.')

files = [
    assets / '先读我.txt',
    assets / report['game'],
    assets / '游戏手册.html',
    assets / (title + '-实机短片.mp4'),
    assets / '验收数据.json',
]
images = sorted((assets / '实机截图').glob('[0-9][0-9]-*'))
require([f.name[:2] for f in images] == [f'{i:02d}' for i in range(17)], 'Unexpected gallery list.')
require(all(f.suffix in {'.jpg', '.png'} for f in images), 'Unexpected gallery file.')
files += images
require(all(f.is_file() and assets.resolve() in f.resolve().parents for f in files), 'Bad file list.')

# Never unpack on top of the developer's copy or an existing player save.
with tempfile.TemporaryDirectory(prefix='delivery-', dir=project / 'tmp' / 'qa') as work:
    temp = Path(work)
    archive = temp / destination.name
    unpacked = temp / '解压单机游戏 2027'
    with zipfile.ZipFile(archive, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=7) as bundle:
        for item in files:
            bundle.write(item, item.relative_to(assets).as_posix())
    with zipfile.ZipFile(archive) as bundle:
        require(bundle.testzip() is None, 'Bad archive.')
        require(len(bundle.infolist()) == len(files), 'Bad archive count.')
        bundle.extractall(unpacked)
    for source in files:
        require(sha(source) == sha(unpacked / source.relative_to(assets)), 'File mismatch.')
    subprocess.run(['node', 'tests/report.mjs', str(unpacked)], cwd=project, check=True)
    archive.replace(destination)
print(destination.name, len(files), 'files,', destination.stat().st_size, 'bytes')
print('sha256', sha(destination))
