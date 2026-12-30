from pathlib import Path
from PIL import Image,ImageDraw,ImageOps
from collections import deque
import json,shutil
R=Path('output/imagegen/rebuild-v2');P=R/'review';P.mkdir(exist_ok=True)
N=Image.Resampling.NEAREST

def isolate(im):
 im=im.convert('RGBA');w,h=im.size;px=im.load();q=deque([(x,0) for x in range(w)]+[(x,h-1) for x in range(w)]+[(0,y) for y in range(h)]+[(w-1,y) for y in range(h)]);seen=set()
 while q:
  x,y=q.popleft()
  if (x,y) in seen:continue
  seen.add((x,y));r,g,b,a=px[x,y]
  if not(r<23 and g<33 and b<54 and b-g>5 and b-r>12):continue
  px[x,y]=(0,0,0,0)
  for xx,yy in [(x-1,y),(x+1,y),(x,y-1),(x,y+1)]:
   if 0<=xx<w and 0<=yy<h:q.append((xx,yy))
 return im
for c in ['naruto','sasuke']:
 src=R/'images'/f'{c}-model.png'
 im=Image.open(src).convert('RGBA');im.thumbnail((960,960),N);im.save(P/f'{c}-model.png')
 im=Image.open(src).convert('RGBA');w,h=im.size
 portrait=im.crop((w//2,h//2,w,h));portrait.thumbnail((300,300),N);portrait.save(P/f'{c}-portrait.png')

im=Image.open(R/'images/naruto-locomotion.png').convert('RGBA');w,h=im.size
frames=[];cells=[]
for j in range(16):
 x=j%4;y=j//4
 tile=isolate(im.crop((round(x*w/4)+3,round(y*h/4)+3,round((x+1)*w/4)-3,round((y+1)*h/4)-3)))
 cells.append(tile)
# Use one shared body scale for the whole sheet; never resize a crouch to standing height.
standing=[cells[j].getbbox() for j in range(8)];unit=112/(sum(b[3]-b[1] for b in standing if b)/len(standing))
sheet=Image.new('RGBA',(256*8,192*2));rows=[]
for j,tile in enumerate(cells):
 box=tile.getbbox();tile=tile.crop(box)
 scale=unit
 tile=tile.resize((round(tile.width*scale),round(tile.height*scale)),N)
 frame=Image.new('RGBA',(256,192));frame.alpha_composite(tile,(96-tile.width//2,176-tile.height))
 sheet.alpha_composite(frame,((j%8)*256,(j//8)*192))
 bg=Image.new('RGBA',(512,384),'#101828');bg.alpha_composite(frame.resize((512,384),N),(0,0));rows.append(bg.convert('RGB'))
sheet.save(P/'naruto-locomotion-candidate.png')
run=rows[8:];run[0].save(P/'naruto-run-normal.gif',save_all=True,append_images=run[1:],duration=85,loop=0,disposal=2)
run[0].save(P/'naruto-run-slow.gif',save_all=True,append_images=run[1:],duration=220,loop=0,disposal=2)
clips=['idle','move','turn','a1','a2','a3','a4','a5','hitstun','launched','knockdown','wakeup','dead']
manifest={'version':2,'ready':False,'note':'產圖上游配額阻擋，候選圖未通過逐格美術驗收，不可冒稱完整新動畫。','characters':{c:{'requiredClips':clips,'approvedClips':[],'missingClips':clips} for c in ['naruto','sasuke']},'savedImages':3,'attempts':len(json.loads((R/'generation-ledger.json').read_text())['attempts'])}
(P/'readiness.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2))
ledger=json.loads((R/'generation-ledger.json').read_text())
ledger['blocked_reason']='HTTP 429: no available image quota / Upstream rate limit exceeded'
ledger['paid_requests_paused']=True;ledger['saved_images']=sum(a['status']=='saved' for a in ledger['attempts']);ledger['reserved_upper_bound']=round(len(ledger['attempts'])*.1,2)
for a in ledger['attempts']:
 if a['status']=='no_output':a['error']='HTTP 429 upstream image quota/rate limit; no image saved; counted against request limit conservatively'
(R/'generation-ledger.json').write_text(json.dumps(ledger,ensure_ascii=False,indent=2))
shutil.copy(R/'generation-ledger.json',P/'generation-ledger.json')
shutil.copy('docs/rebuild/機制與驗收.md',P/'機制與驗收.md')
md='''# V2 第一階段差距清單

**狀態：未完成，未通過美術驗收。現有遊戲首頁未被替換。**

## 已實作及測試

- 每段普攻獨立時間軸、接觸幀、位移、命中取消與反應類型。
- 固定60Hz模擬；30／60／120Hz驅動結果相同。
- 兩人模擬長連段：各12.38秒、29擊、478／1000傷害；已測試落地／起身後結束連擊計數。
- 替身需1點、零點不能使用、15秒冷卻、抓取限制；保留1.05秒無敵測試值，未冒稱現行官方精確時長。
- 119／120／121ms雙按、299／300／301ms長按邊界、互滑、滑普攻、取消與不重複出招。
- 練習場慢速、暫停、逐格、輸入與判定顯示；KO及下一回合重置。

## 全新圖片

成功保存兩張角色基準及一張鳴人移動候選板，均使用指定gpt-image-2.6。候選板排圖及GIF只供檢查素材，**唔係完成嘅遊戲內動作短片**。

![鳴人基準](naruto-model.png)
![佐助基準](sasuke-model.png)
![鳴人跑步候選正常速度](naruto-run-normal.gif)
![鳴人跑步候選慢放](naruto-run-slow.gif)

## 未達標／阻擋

- 缺佐助移動板、雙方受擊／倒地板、四張普攻板，不能完成新人物動作驗收。
- 鳴人移動候選板仍有待機姿勢跨度偏大、跑步腿部變化不足等問題，唔標成正式通過。
- 只完成戰鬥底層自動化測試；新美術下嘅手感、真實手機、完整遊戲短片未驗收。
- 十二技能分支重繪、抓取／奧義全屏動畫、新UI、場景、登場、勝利仍未開始擴展。

## API與預算

共8次請求、3張成功保存、5次HTTP429無輸出。後續分別收到no available image quota及Upstream rate limit exceeded；隔開時間改回原生成端點仍無可用圖片配額。全部可能收費失敗都保守計入25次上限。未折扣價每次0.1，已預留上限0.8平台計價單位，唔代表已實扣0.8。尚有17次請求空間，但上游拒絕服務，因此停止付費，不自行換模型或追加額度。

恢復條件：Moflux同一模型嘅上游image quota恢復；繼續從缺少嘅第一張普攻板開始，不重做成功模型，不重置請求計數。

[機制依據](機制與驗收.md) · [請求紀錄](generation-ledger.json)
'''
(P/'第一階段驗收.md').write_text(md)
page='''<!doctype html><html lang="zh-HK"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>重製 V2｜第一階段進度與差距</title><style>*{box-sizing:border-box}body{margin:0;background:#080d17;color:#e8eef7;font:16px/1.7 system-ui,-apple-system,sans-serif}main{max-width:1120px;margin:auto;padding:48px 24px}small{color:#91a5bf;letter-spacing:.12em}h1{font-size:clamp(30px,5vw,52px);line-height:1.18;margin:16px 0}h2{font-size:23px;margin:8px 0 12px}p{color:#b1bfd2}.status{border-left:3px solid #ffb559;padding:12px 18px;background:#221d18;margin:28px 0}.grid{display:grid;grid-template-columns:1fr 1fr;gap:22px}.card{background:#101a2a;border:1px solid #26354a;border-radius:12px;overflow:hidden;padding:22px;margin:20px 0}.card img{width:100%;height:auto;display:block;image-rendering:pixelated;border-radius:6px}.stats{display:flex;gap:24px;flex-wrap:wrap;margin:28px 0}.stats b{font-size:32px;color:#ffce7c;display:block}.stats span{font-size:13px;color:#a9b9cd}a{color:#a9d3ff}nav{display:flex;gap:16px;flex-wrap:wrap}.button{display:inline-block;border:1px solid #49617f;border-radius:6px;padding:10px 16px;text-decoration:none}.muted{font-size:13px;color:#8fa3bd}.row{border-top:1px solid #2c3a50;padding:12px 0}li{margin:6px 0}@media(max-width:760px){.grid{grid-template-columns:1fr}main{padding:28px 18px}}</style><main><small>SHINOBI DUEL / REBUILD V2 / PHASE 01</small><h1>先把動作同手感做好。<br>未過關，就唔當成品。</h1><div class="status"><strong>第一階段尚未完成美術驗收</strong><br>產圖上游回覆 HTTP 429 配額不足；已停止付費請求。舊版遊戲首頁保留。</div><div class="stats"><div><b>12.38s</b><span>模擬測試連段時間</span></div><div><b>478 / 1000</b><span>單次測試連段傷害</span></div><div><b>3 / 8</b><span>成功圖片／已記錄請求</span></div></div><nav><a class="button" href="第一階段驗收.md">完整差距清單 MD</a><a class="button" href="lab/">戰鬥底層測試（舊版參考畫面）</a><a class="button" href="../../">現有可玩版</a></nav><p class="muted">下方係新產角色模型與候選動作，唔係已完成嘅遊戲內動畫。測試入口只用舊版參考畫面驗證新判定，唔作新美術成品。</p><div class="grid"><section class="card"><h2>六道鳴人・全新造型基準</h2><img src="naruto-model.png" alt="全新六道鳴人模型"></section><section class="card"><h2>輪迴眼佐助・全新造型基準</h2><img src="sasuke-model.png" alt="全新輪迴眼佐助模型"></section></div><section class="card"><h2>鳴人跑步・候選素材檢查</h2><p>正常速度／慢放。尚有腿部變化不足及待機姿勢跨度偏大問題，未列正式通過。</p><div class="grid"><img src="naruto-run-normal.gif" alt="鳴人候選跑步正常速度"><img src="naruto-run-slow.gif" alt="鳴人候選跑步慢放"></div></section><section class="card"><h2>目前已驗證</h2><div class="row">固定60Hz判定；30／60／120Hz驅動結果一致。</div><div class="row">兩人各29擊、12.38秒、478傷害；命中取消與接觸幀同步。</div><div class="row">替身資源、抓取限制、輸入時間邊界、手勢取消、KO與下一回合。</div><div class="row">瀏覽器已實測29擊、478傷害、12.38秒及逐格+1；手機橫屏面板溢出已修正，實體手機未測。</div></section><section class="card"><h2>下一個完成條件</h2><p>補齊兩人普攻、受擊與倒地動作板，完成逐格美術及實玩驗收，先能進入主技能與全屏動畫階段。</p><p>預算未耗盡，但服務目前拒絕生成；唔會換模型、增加額度或用靜圖推拉冒充新動作。</p><a href="generation-ledger.json">查看完整請求紀錄</a></section><p class="muted">非官方同人格鬥製作。角色權利屬原權利人；新圖使用Moflux gpt-image-2.6生成及本地去底、排圖。實體手機與完整新美術尚未驗證。</p></main></html>'''
stage2=Path('docs/rebuild/第二階段更新.md')
shutil.copy(stage2,P/'第二階段更新.md')
page=page.replace('<nav>', '<section class="card"><h2>V2.1：判定修正與技能抓取</h2><p>已修正共用技能姿勢、暫停殘留輸入、練習重置及特寫逐格卡住問題。16條技能時間軸已接通；鳴人完整抓取、佐助分段可替身。</p><p>新增選招測試、近身重置、對手替身與抓取剩餘時間。新美術及全屏動畫仍待產圖服務恢復。</p><a href="第二階段更新.md">詳細修正與測試紀錄 MD →</a></section><nav>',1)
(P/'index.html').write_text(page)
print('Review packaged; readiness=false; images=3; attempts=8; no old art marked as new.')
