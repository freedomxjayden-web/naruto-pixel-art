"""Publish only an isolated preview; never mutate the existing homepage or lab."""
from pathlib import Path
import shutil,json,hashlib,html,re

ROOT=Path(__file__).resolve().parents[1]
REPO=ROOT/'output/imagegen/skill-final'
DEST=REPO/'preview/rebuild-v2'
HOME=REPO/'index.html'
before=hashlib.sha256(HOME.read_bytes()).hexdigest()
assert before.startswith('bdf8c1d893300fa0')
lab=DEST/'core-lab'
shutil.copytree(ROOT/'dist',lab,dirs_exist_ok=True,ignore=shutil.ignore_patterns('.DS_Store','__pycache__'))
for unwanted in lab.rglob('.DS_Store'):unwanted.unlink()
# Only remove obsolete build bundles in this new isolated preview path.
bundles={p.name for p in (ROOT/'dist/assets').glob('index-*')}
for p in (lab/'assets').glob('index-*'):
    if p.name not in bundles:p.unlink()

media=DEST/'core-art';media.mkdir(exist_ok=True)
source=ROOT/'output/imagegen/rebuild-v2'
for p in (source/'review/core-v3').glob('*'):
    if p.suffix in ('.png','.gif'):shutil.copy2(p,media/p.name)
for p in (source/'images').glob('naruto-core-*.png'):shutil.copy2(p,media/p.name)
for p in (source/'prompts').glob('naruto-core-*.txt'):shutil.copy2(p,media/p.name)
shutil.copy2(source/'generation-ledger.json',media/'generation-ledger.json')
shutil.copy2(source/'review/sasuke-new-clips.png',media/'sasuke-reviewed.png')
for p in [ROOT/'docs/rebuild/鳴人核心版交付.md',ROOT/'docs/rebuild/鳴人完整設計驗收稿.md',ROOT/'docs/rebuild/空戰與圖片特效修正.md',ROOT/'docs/rebuild/全招式重設與分鏡草案.md',ROOT/'docs/rebuild/美術檢視修正V5.md']:
    shutil.copy2(p,media/p.name)

# Keep a reproducible source snapshot; allowlist excludes credentials and local environment.
snapshot=DEST/'core-source'
for name in ['src','scripts','docs']:
    shutil.copytree(ROOT/name,snapshot/name,dirs_exist_ok=True,ignore=shutil.ignore_patterns('__pycache__','.DS_Store','*.pyc'))
for name in ['package.json','package-lock.json','tsconfig.json','vite.config.ts','index.html']:
    shutil.copy2(ROOT/name,snapshot/name)

style='''body{margin:0;background:#0d1420;color:#e1e8f0;font:16px/1.7 system-ui}main{max-width:1040px;margin:auto;padding:26px 20px}h1,h2{color:#ffe0a0}a{color:#9fe4ff}nav{display:flex;gap:22px;flex-wrap:wrap}.cta{display:inline-block;background:#f5c46a;color:#151924;padding:12px 24px;border-radius:6px;font-weight:700;text-decoration:none}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:18px}article{background:#151f30;padding:16px;border:1px solid #34445d;border-radius:9px}img{width:100%;image-rendering:pixelated}code{color:#ffdc9b}.note{border-left:3px solid #f5c46a;padding:10px 16px;background:#171d2b}'''
cards=''.join(f'<article><h3>{label}</h3><img src="core-art/{name}.gif" alt="{label}"></article>' for name,label in [('jump','本體起跳'),('air_kick','空中踢擊'),('air_finish','下擊與落地'),('low_sweep','低重心掃地'),('dash_palm','前衝推掌'),('fx-rasengan','獨立螺旋丸圖片'),('fx-bijuu','獨立尾獸玉手裏劍'),('fx-impact','獨立命中效果'),('fx-steam','獨立蒸氣效果')])
originals=''.join(f'<li><a href="core-art/{p.name}">{html.escape(p.name)}</a> · <a href="core-art/{p.stem}.txt">提示詞</a></li>' for p in sorted((source/'images').glob('naruto-core-*.png')))
page=f'''<!doctype html><html lang="zh-HK"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>鳴人核心版 V5｜新繪動作驗收</title><style>{style}</style><main>
<nav><a href="core-lab/?v=5.1">開始試玩</a><a href="lab/?v=2.1">上一版測試</a><a href="../../">原有首頁</a></nav>
<h1>鳴人核心版 V5：新繪動作驗收</h1><p>修正長按投擲銜接、放手錨點與能量爆發；修復黑棒，接入淺色上衣佐助，改善同屏比例、求道玉弧線與水面倒影。今輪沒有新增產圖費。</p>
<p><a class="cta" href="core-lab/?v=5.1">開始試玩 · 建議先揀練習場</a></p>
<p class="note">這是核心驗收版。新組合技、完整奧義與佐助雙架勢尚未重製；鳴人核心特效改用獨立PNG動畫；舊佐助及參考奧義尚未全面重畫。未做實體手機驗證。</p>
<h2>先試這幾項</h2><ol><li>近身重置，J連打中路；↑＋J本體跳起空中接力、↓＋J低蹲黑棒掃地。命中後可轉路。</li><li>K短按向前捉取。按住K防護，再用「對手出拳」測霸體反擊；未擋到時按J是無霸體派生。</li><li>L短按與長按比較。E順序切尾獸；L在冷卻時切換，觀察剩餘冷卻不刷新。</li><li>用慢放、暫停與逐格檢查接觸；手機使用虛擬搖桿及對應按鈕。</li></ol>
<h2>新圖動作預覽</h2><p>以下GIF是排圖檢查循環，遊戲內使用接觸事件時間軸。</p><div class="grid">{cards}</div>
<h2>預算與檔案</h2><p>本輪0次，累計22／25次，最多餘3次。累計保守預留2.2平台計價單位，不是實際帳單或餘額；固定Moflux gpt-image-2.6。</p>
<ul>{originals}<li><a href="core-art/contact.png">全部31組人體動作排圖</a></li><li><a href="core-art/鳴人核心版交付.md">V3歷史驗證紀錄 MD</a></li><li><a href="core-art/鳴人完整設計驗收稿.md">完整設計稿 MD</a></li><li><a href="core-art/美術檢視修正V5.md">V5核對、修正及未完成項目 MD</a></li><li><a href="core-art/sasuke-reviewed.png">佐助基本動作排圖</a></li><li><a href="core-art/空戰與圖片特效修正.md">V4修正與驗證紀錄 MD</a></li><li><a href="core-art/fx-contact.png">8組特效排圖</a></li><li><a href="core-art/generation-ledger.json">累計請求帳本</a></li></ul>
<h2>完成與限制</h2><p>已檢查126個鳴人幀、72個佐助幀及32個獨立特效幀，含透明像素、腳底與深色核心保留；五組程式檢查通過，含30／60／120Hz判定一致。瀏覽器已查看新黑棒、抓取、持丸投擲及844×390橫屏模擬。仍須你驗收外觀與手感，不能以編譯通過稱整個遊戲重製完成。</p></main></html>'''
(DEST/'core-review.html').write_text(page)

# New page local href/src checks, including percent-encoded filenames and query strings.
from urllib.parse import urlsplit,unquote
for match in re.finditer(r'(?:href|src)="([^"]+)"',page):
    url=match.group(1);parts=urlsplit(url)
    if parts.scheme:continue
    target=DEST/unquote(parts.path)
    if target.is_dir():target=target/'index.html'
    assert target.exists(),url
assert hashlib.sha256(HOME.read_bytes()).hexdigest()==before
print('PACKAGED',lab,'homepage unchanged',before[:16])
