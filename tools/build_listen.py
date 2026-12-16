"""
產生某一冊的「跟著女孩聽」跟讀頁內容（加密版）。

儲存庫是公開的，所以這裡只放加密後的檔案：
原稿（content.json）、原始音檔、解鎖碼都由你自己保管，不要放進儲存庫。

怎麼跑（在儲存庫最外層）：
    pip install cryptography fonttools brotli      （另外需要 ffmpeg）
    python3 tools/build_listen.py --vol vol1 \
        --content ~/私人資料夾/content.json \
        --audio   ~/私人資料夾/音檔 \
        --code    解鎖碼

會做的事：
  1. 照 2 秒的停頓把每個 mp3 切成一句一句。
  2. 把文字和每一句音檔加密，放到 vol1/listen/data/。
     原稿裡標了 "sample": true 的段落是免費試聽，會另外存一份不加密的（sample.json、s01.mp3…）。
  3. 產生這一冊跟讀頁用的字體（只留用到的字）。

同一冊重跑時，解鎖碼要用同一組，否則已經印在 PDF 上的連結會失效。
"""
import argparse
import base64
import hashlib
import json
import os
import re
import secrets
import shutil
import subprocess
import tempfile

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ITER = 150000
PAD = 0.12          # 每句前後多留的秒數
SILENCE = 1.2       # 停頓超過幾秒算一句的分界


def silences(path):
    out = subprocess.run(
        ['ffmpeg', '-hide_banner', '-i', path, '-af', f'silencedetect=noise=-40dB:d={SILENCE}', '-f', 'null', '-'],
        capture_output=True, text=True).stderr
    dur = re.search(r'Duration: (\d+):(\d+):([\d.]+)', out)
    dur = int(dur[1]) * 3600 + int(dur[2]) * 60 + float(dur[3])
    starts = [float(x) for x in re.findall(r'silence_start: ([\d.]+)', out)]
    ends = [float(x) for x in re.findall(r'silence_end: ([\d.]+)', out)]
    return dur, list(zip(starts, ends + [dur] * (len(starts) - len(ends))))


def split(path, n, tmp):
    dur, sil = silences(path)
    sil = [(s, e) for s, e in sil if s > 0.05 and e < dur - 0.05]  # 開頭、結尾的空白不算分界
    if len(sil) != n - 1:
        raise SystemExit(f'{os.path.basename(path)}：找到 {len(sil) + 1} 句，原稿是 {n} 句，請檢查音檔或原稿。')
    bounds = [0.0] + [x for s, e in sil for x in (s + PAD, e - PAD)] + [dur]
    files = []
    for i in range(n):
        a, b = bounds[2 * i], bounds[2 * i + 1]
        out = os.path.join(tmp, f'{os.path.basename(path)}.{i}.mp3')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', path, '-ss', f'{a:.3f}', '-to', f'{b:.3f}',
                        '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '48k', out], check=True)
        files.append(out)
    return files


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--vol', required=True)
    ap.add_argument('--content', required=True)
    ap.add_argument('--audio', required=True)
    ap.add_argument('--code', required=True)
    a = ap.parse_args()

    content = json.load(open(a.content, encoding='utf-8'))
    out_dir = os.path.join(ROOT, a.vol, 'listen')
    data_dir = os.path.join(out_dir, 'data')
    shutil.rmtree(data_dir, ignore_errors=True)
    os.makedirs(data_dir)

    # 哪一句用哪個音檔的第幾句
    need = {}
    for page in content['pages']:
        for g in page['groups']:
            for line in g['lines']:
                track = line.get('track') or g['track']
                line['_ref'] = (track, need.get(track, 0))
                need[track] = need.get(track, 0) + 1

    salt = secrets.token_bytes(16)
    key = AESGCM(hashlib.pbkdf2_hmac('sha256', a.code.encode('utf-8'), salt, ITER, 32))

    def seal(raw):
        iv = secrets.token_bytes(12)
        return iv + key.encrypt(iv, raw, None)

    names = {}
    plain_files = {}
    total = 0
    with tempfile.TemporaryDirectory() as tmp:
        for track, n in need.items():
            src = os.path.join(a.audio, track + '.mp3')
            for i, f in enumerate(split(src, n, tmp)):
                name = 'a%02d' % (len(names) + 1)
                names[(track, i)] = name
                plain_files[(track, i)] = open(f, 'rb').read()
                blob = seal(open(f, 'rb').read())
                total += len(blob)
                open(os.path.join(data_dir, name + '.bin'), 'wb').write(blob)

    # 免費試聽：不加密
    sample = []
    for page in content['pages']:
        for g in page['groups']:
            if not g.get('sample'):
                continue
            lines = []
            for line in g['lines']:
                sname = 's%02d' % (sum(len(x['lines']) for x in sample) + len(lines) + 1)
                open(os.path.join(data_dir, sname + '.mp3'), 'wb').write(plain_files[line['_ref']])
                lines.append({'ko': line['ko'], 'zh': line['zh'], 'a': sname})
            sample.append({'page': page['id'], 'title': page['title'], 'lines': lines})
    json.dump(sample, open(os.path.join(data_dir, 'sample.json'), 'w', encoding='utf-8'), ensure_ascii=False)

    for page in content['pages']:
        for g in page['groups']:
            g.pop('track', None)
            g.pop('sample', None)
            for line in g['lines']:
                line['a'] = names[line.pop('_ref')]
                line.pop('track', None)

    raw = json.dumps(content, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
    open(os.path.join(data_dir, 'content.bin'), 'wb').write(seal(raw))
    json.dump({'salt': base64.b64encode(salt).decode(), 'iter': ITER, 'audio': len(names)},
              open(os.path.join(data_dir, 'meta.json'), 'w'))
    print(f'{len(names)} 句音檔，共 {total // 1024} KB')

    # 這一冊跟讀頁用的字體
    text = raw.decode('utf-8')
    for f in ['assets/listen.js', os.path.join(a.vol, 'listen', 'index.html'), os.path.join(a.vol, 'listen', 'config.js')]:
        text += open(os.path.join(ROOT, f), encoding='utf-8').read()
    text += ''.join(chr(c) for c in range(0x20, 0x7F))
    text += '，。、；：？！「」『』（）《》〈〉…—～・＋／％０１２３４５６７８９'
    text += ''.join(chr(c) for c in range(0x3131, 0x3164))  # 40 音字母
    with tempfile.NamedTemporaryFile('w', suffix='.txt', delete=False, encoding='utf-8') as t:
        t.write(''.join(sorted(set(text))))
    for src, out in [('MaokenAssortedSans-TC.ttf', 'zh.woff2'), ('GamjaFlower-Regular.ttf', 'ko.woff2')]:
        dst = os.path.join(out_dir, out)
        subprocess.run(['pyftsubset', os.path.join(ROOT, 'tools', 'fonts-src', src), '--text-file=' + t.name,
                        '--flavor=woff2', '--layout-features=*', '--output-file=' + dst], check=True,
                       stderr=subprocess.DEVNULL)
        print(out, os.path.getsize(dst) // 1024, 'KB')
    os.remove(t.name)


if __name__ == '__main__':
    main()
