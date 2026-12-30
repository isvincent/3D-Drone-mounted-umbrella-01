"""檢查檔案、更新離線快取版本，並打包成可上傳 GitHub 的 zip。

用法：python tools/release.py
"""
import hashlib, re, sys, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
NAME = 'drone-umbrella-3d'
KEEP = ['index.html', 'manifest.webmanifest', 'sw.js', 'README.md', '.nojekyll', '.gitignore', 'css', 'js', 'vendor', 'icons', 'docs', 'tools', 'LICENSE', 'THIRD_PARTY.md']
SKIP = {'__pycache__', '__t.js'}

sw = ROOT / 'sw.js'
text = sw.read_text(encoding='utf-8')
files = [f for f in re.findall(r"'([^']+)'", text.split('const FILES')[1].split(';')[0]) if f != './']

missing = [f for f in files if not (ROOT / f).is_file()]
unlisted = [p.relative_to(ROOT).as_posix() for d in ('js', 'css', 'vendor') for p in (ROOT / d).rglob('*')
            if p.is_file() and p.suffix in ('.js', '.css') and p.name not in SKIP and p.relative_to(ROOT).as_posix() not in files]
if missing or unlisted:
    sys.exit(f'sw.js 清單需要修正：找不到 {missing}；未列入 {unlisted}')

h = hashlib.sha256()
for f in files:
    h.update(f.encode()); h.update((ROOT / f).read_bytes())
version = 'drone-umbrella-' + h.hexdigest()[:10]
sw.write_text(re.sub(r"const VERSION = '[^']+'", f"const VERSION = '{version}'", text), encoding='utf-8', newline='\n')

out = ROOT / 'dist' / f'{NAME}.zip'
out.parent.mkdir(exist_ok=True)
n = 0
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    for k in KEEP:
        p = ROOT / k
        for q in ([p] if p.is_file() else sorted(p.rglob('*')) if p.is_dir() else []):
            if q.is_file() and not SKIP & set(q.parts):
                z.write(q, f'{NAME}/{q.relative_to(ROOT).as_posix()}'); n += 1
print(f'{version}  {n} 個檔案  {out.stat().st_size / 1e6:.2f} MB  {out}')
