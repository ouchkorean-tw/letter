"""
重新產生網頁用的字體檔（只留頁面用到的字，檔案才小、手機才載得快）。

什麼時候要跑：改了任何一冊的 config.js 文字之後。
怎麼跑（在儲存庫最外層）：
    pip install fonttools brotli
    python3 tools/build_fonts.py

沒跑也不會壞：缺的字會自動用手機內建字體顯示，只是字型會不一樣。
"""
import glob
import os
import subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'tools', 'fonts-src')
OUT = os.path.join(ROOT, 'assets', 'fonts')

files = ['assets/app.js', 'apps-script/Code.gs'] + glob.glob('vol*/config.js', root_dir=ROOT) + glob.glob('vol*/index.html', root_dir=ROOT)
text = ''.join(open(os.path.join(ROOT, f), encoding='utf-8').read() for f in files)
text += ''.join(chr(c) for c in range(0x20, 0x7F))
text += '，。、；：？！「」『』（）《》〈〉…—～・＋／％０１２３４５６７８９'

chars = os.path.join(SRC, '_chars.txt')
with open(chars, 'w', encoding='utf-8') as f:
    f.write(''.join(sorted(set(text))))

for src, out in [('MaokenAssortedSans-TC.ttf', 'maoken.woff2'), ('GamjaFlower-Regular.ttf', 'gamja.woff2')]:
    subprocess.run([
        'pyftsubset', os.path.join(SRC, src),
        '--text-file=' + chars, '--flavor=woff2', '--layout-features=*',
        '--output-file=' + os.path.join(OUT, out)
    ], check=True)
    print(out, os.path.getsize(os.path.join(OUT, out)) // 1024, 'KB')

os.remove(chars)
