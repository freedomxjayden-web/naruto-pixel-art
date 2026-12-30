"""Add one review candidate without overwriting existing public versions."""
from pathlib import Path
import hashlib,json,shutil,re
from urllib.parse import urlsplit,unquote
ROOT=Path(__file__).resolve().parents[1];REPO=ROOT/'output/imagegen/skill-final';DEST=REPO/'preview/rebuild-v2'
protected=[REPO/'index.html',DEST/'core-lab/index.html',DEST/'core-review.html',DEST/'core-motion/index.html',DEST/'motion-review.html']
before={p:hashlib.sha256(p.read_bytes()).hexdigest() for p in protected}
assert before[protected[0]].startswith('bdf8c1d893300fa0')
shutil.copytree(ROOT/'dist',DEST/'middle-lab',dirs_exist_ok=True,ignore=shutil.ignore_patterns('.DS_Store'))
media=DEST/'middle-art';media.mkdir(exist_ok=True)
for p in (ROOT/'output/imagegen/rebuild-v2/review/middle-v7').glob('*'):
    if p.suffix in ['.gif','.png','.json']:shutil.copy2(p,media/p.name)
shutil.copy2(ROOT/'docs/rebuild/鳴人中路30幀驗收.md',media/'notes.md')
shutil.copy2(ROOT/'output/imagegen/rebuild-v2/generation-ledger.json',media/'generation-ledger.json')
for name in ['naruto-middle-chain-v7','naruto-middle-chain-cleanup-v7','naruto-rasengan-master-v6']:
    shutil.copy2(ROOT/f'output/imagegen/rebuild-v2/prompts/{name}.txt',media/f'{name}.txt')
# Make the decoded animated source's real format explicit in the public copy.
shutil.copy2(ROOT/'output/imagegen/rebuild-v2/images/naruto-rasengan-master-v6.png',media/'rasengan-source.gif')
snapshot=DEST/'middle-source'
for name in ['src','scripts']:
    shutil.copytree(ROOT/name,snapshot/name,dirs_exist_ok=True,ignore=shutil.ignore_patterns('__pycache__','.DS_Store','*.pyc'))
for name in ['package.json','package-lock.json','tsconfig.json','vite.config.ts','index.html']:shutil.copy2(ROOT/name,snapshot/name)
page='''<!doctype html><html lang="zh-HK"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>鳴人中路普攻｜30張人物畫驗收</title><style>
body{margin:0;background:#0d1420;color:#e1e8f0;font:17px/1.8 system-ui}main{max-width:1100px;margin:auto;padding:30px 22px}h1,h2{color:#ffe0a0}a{color:#9fe4ff}img{max-width:100%;image-rendering:pixelated}nav{display:flex;gap:24px;flex-wrap:wrap}.cta{display:inline-block;background:#f5c46a;color:#151924;padding:12px 24px;border-radius:6px;font-weight:700;text-decoration:none}.note{border-left:3px solid #f5c46a;padding:12px 18px;background:#171d2b}table{border-collapse:collapse;width:100%}td,th{text-align:left;padding:10px;border-bottom:1px solid #34445d}</style><main>
<nav><a href="middle-lab/">試玩新中路普攻</a><a href="core-lab/?v=5.1">V5對照</a><a href="../../">原有首頁</a></nav>
<h1>拳 → 肘 → 踢 → 突進螺旋丸</h1><p>鳴人中路四段，30張人物動作已接入遊戲。這次集中驗收一整段戰鬥；其他路線、技能、佐助架勢及全屏演出尚未全面重製。</p>
<p><a class="cta" href="middle-lab/">開練習場 · 試完整四段</a></p><p>選鳴人 → 練習場 → 近身重置 → 按住 J 或普攻鍵。亦可逐下按控制段數。用慢放、暫停及逐格檢查；離開對手再試落空收招。</p>
<h2>正常速度</h2><img src="middle-art/normal.gif" alt="實際模擬結果重建的四段普攻"><p>預覽以遊戲固定步進資料、人物圖及獨立特效圖片重建，並非瀏覽器錄影。可見真實位移、接觸、受擊及落地；背景和介面省略。</p>
<h2>四分之一速度</h2><img src="middle-art/slow.gif" alt="四分之一速度的普攻與受擊">
<h2>今次改動</h2><table><tr><th>段落</th><th>人物畫</th><th>重點</th></tr><tr><td>短拳</td><td>6張</td><td>蓄勢、打肋腹、收手接肘</td></tr><tr><td>肘擊</td><td>6張</td><td>屈臂肘尖前送，接觸幀局部重畫</td></tr><tr><td>短踢</td><td>6張</td><td>抬膝、伸腿、收腿、開掌接丸</td></tr><tr><td>螺旋丸</td><td>12張</td><td>落步、沉髖、蹬地、貼掌、受力、收手</td></tr></table><p>手掌逐張定位；位移接近對手時煞停。傷害同接觸圖共用時間軸，命中停頓逐段加重。末段對手先折腹，再浮空及落地，仍可按既有規則替身。</p>
<h2>30張動作排圖</h2><a href="middle-art/contact.png"><img src="middle-art/contact.png" alt="拳肘踢各6張與螺旋丸12張"></a>
<p class="note">更正上輪：螺旋丸來源雖叫.png，實際是12幀GIF；此前只看第一幀而誤判成單張。現已解碼全部，清理多餘拳頭並接入。新拳肘踢亦做了重複肢體清理。人物細節、肘擊轉體及跨段銜接仍待你驗收，未宣稱已達全遊戲成品質素。</p>
<h2>驗證與額度</h2><p>編譯與五組戰鬥／圖片／操作檢查通過，含30／60／120Hz、接觸同步、落空、替身、冷卻與左右朝向。30張圖通過透明、裁切、互異與去背景檢查。未做實體手機測試。</p><p>今次2次，累計25／25次；保守預留2.5平台計價單位，實際扣費未核實。已停止付費，不增加額度。使用指定Moflux gpt-image-2.6及imagegen fallback CLI。</p>
<p><a href="middle-art/notes.md">完整MD驗收稿</a> · <a href="middle-art/generation-ledger.json">產圖帳本</a> · <a href="middle-art/rasengan-source.gif">取回的原始12幀GIF</a></p><p>提示詞：<a href="middle-art/naruto-middle-chain-v7.txt">拳肘踢</a> · <a href="middle-art/naruto-middle-chain-cleanup-v7.txt">肢體修訂</a> · <a href="middle-art/naruto-rasengan-master-v6.txt">螺旋丸</a></p></main></html>'''
(DEST/'middle-review.html').write_text(page)
for url in re.findall(r'(?:href|src)="([^"]+)"',page):
    parts=urlsplit(url)
    if parts.scheme:continue
    path=DEST/unquote(parts.path)
    if path.is_dir():path=path/'index.html'
    assert path.exists(),url
assert all(hashlib.sha256(p.read_bytes()).hexdigest()==sha for p,sha in before.items())
print('Packaged middle-lab; homepage, V5 and previous motion test unchanged.')
