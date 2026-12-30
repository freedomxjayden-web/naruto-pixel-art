"""Publish only the isolated palm timing test, preserving the existing V5 game."""
from pathlib import Path
import hashlib,shutil,re
from urllib.parse import urlsplit,unquote

ROOT=Path(__file__).resolve().parents[1]
REPO=ROOT/'output/imagegen/skill-final'
DEST=REPO/'preview/rebuild-v2'
protected=[REPO/'index.html',DEST/'core-lab/index.html',DEST/'core-review.html']
before={p:hashlib.sha256(p.read_bytes()).hexdigest() for p in protected}
assert before[protected[0]].startswith('bdf8c1d893300fa0')
target=DEST/'core-motion'
shutil.copytree(ROOT/'dist',target,dirs_exist_ok=True,ignore=shutil.ignore_patterns('.DS_Store'))
current={p.name for p in (ROOT/'dist/assets').glob('index-*')}
for p in (target/'assets').glob('index-*'):
    if p.name not in current:p.unlink()
media=DEST/'motion-art';media.mkdir(exist_ok=True)
for p in (ROOT/'output/imagegen/rebuild-v2/review/palm-timing').glob('*'):
    shutil.copy2(p,media/p.name)
shutil.copy2(ROOT/'docs/rebuild/動作質素與螺旋丸時序修正.md',media/'notes.md')
shutil.copy2(ROOT/'output/imagegen/rebuild-v2/generation-ledger.json',media/'generation-ledger.json')
snapshot=DEST/'motion-source'
for name in ['src/characters/palmTiming.ts','src/characters/normalMoves.ts','src/render/coreSprites.ts','src/render/corePreview.ts','src/main.ts','scripts/verify-core.ts','scripts/build_palm_review.py','scripts/package_palm_preview.py']:
    dst=snapshot/name;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(ROOT/name,dst)
page='''<!doctype html><html lang="zh-HK"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>螺旋丸動作時序驗收</title><style>
body{margin:0;background:#0d1420;color:#e1e8f0;font:17px/1.8 system-ui}main{max-width:1000px;margin:auto;padding:30px 22px}h1,h2{color:#ffe0a0}a{color:#9fe4ff}img{width:100%;image-rendering:pixelated}nav{display:flex;gap:24px;flex-wrap:wrap}.cta{display:inline-block;background:#f5c46a;color:#151924;padding:12px 24px;border-radius:6px;font-weight:700;text-decoration:none}.note{border-left:3px solid #f5c46a;padding:12px 18px;background:#171d2b}</style><main>
<nav><a href="core-motion/">試玩時序修正版</a><a href="core-lab/?v=5.1">V5 對照</a><a href="../../">原有首頁</a></nav>
<h1>螺旋丸：先修動作時序，再補人物畫</h1>
<p class="note">整體還原度、動作及手感未通過驗收。本次重用既有圖片修正中路第四擊，沒有把單張新圖當成完整動畫。新產圖不符合十二格要求，已拒收並暫停付費。</p>
<a class="cta" href="core-motion/">試玩 · 鳴人練習場</a>
<p>近身重置後 J 連打，觀察第四擊。原版過早前滑、接觸後迅速收手；此版先收腿，130ms 起步、250ms 接觸、300ms 煞停，推掌保留至 500ms。可用練習場慢放、逐格及判定顯示核對。</p>
<h2>正常速度：左 V5、右時序修正</h2><img src="motion-art/normal.gif" alt="既有圖片的原地姿勢時序對比"><p>只比較原地姿勢播放，並非實機錄影；不含世界位移或命中反應。右側仍然缺落步、轉髖與回收過渡畫。</p>
<h2>四分之一速度</h2><img src="motion-art/slow.gif" alt="四分之一速度的姿勢時序對比">
<h2>下一個美術驗收門檻</h2><p>收腿落步 → 沉髖成丸 → 後腳蹬地 → 肩胯帶手 → 貼掌接觸及敵人折腹 → 本體頂住力量 → 收手。每拍需要真正不同且連續的人物畫；單純增加特效、震鏡或重複既有姿勢不能補足。</p>
<h2>驗證與預算</h2><p>五組工程／戰鬥檢查通過，新增蓄勢不滑行、突進前移、收手前煞停及接觸姿勢保持檢查。瀏覽器已開啟練習場並檢查，未做實體手機驗證，亦未宣稱美術通過。</p><p>今次 1 次，累計 23／25 次請求；保守預留 2.3 平台計價單位，實際扣費未核實。餘下最多 2 次，已暫停收費。使用 Moflux gpt-image-2.6。</p>
<p><a href="motion-art/notes.md">詳細缺口及修正 MD</a> · <a href="motion-art/generation-ledger.json">產圖帳本</a></p></main></html>'''
(DEST/'motion-review.html').write_text(page)
for url in re.findall(r'(?:href|src)="([^"]+)"',page):
    part=urlsplit(url)
    if part.scheme:continue
    p=DEST/unquote(part.path)
    if p.is_dir():p=p/'index.html'
    assert p.exists(),url
assert all(hashlib.sha256(p.read_bytes()).hexdigest()==sha for p,sha in before.items())
print('PACKAGED isolated core-motion; homepage and V5 review/game unchanged.')
