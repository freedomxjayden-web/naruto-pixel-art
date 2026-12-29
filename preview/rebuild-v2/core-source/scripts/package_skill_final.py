from pathlib import Path
from PIL import Image,ImageDraw,ImageOps
from collections import deque
import json,shutil,html,zipfile
R=Path('output/imagegen/skill-final');L=R/'layers';P=R/'previews';L.mkdir(exist_ok=True);P.mkdir(exist_ok=True)
N=Image.Resampling.NEAREST
T=['鳴人・六道仙人造型','佐助・輪迴眼造型','鳴人一技・影分身螺旋丸','鳴人二技・尾獸查克拉','佐助一技・劍術千鳥','佐助二技・炎遁與須佐','鳴人組合技・影分身尾獸螺旋連擊','佐助組合技・天手力炎遁千鳥','鳴人奧義・六道超大玉螺旋手裏劍','佐助奧義・因陀羅之矢']
B=['造型基準','造型基準','短按：分身螺旋丸｜長按：大玉丸｜滑普攻：查克拉手臂','短按：熔遁投擲｜長按：磁遁近身封印｜滑普攻：沸遁怪力','短按：劍術千鳥｜長按：千鳥銳槍｜滑普攻：千鳥流','短按：加具土命｜長按：須佐炎遁箭｜滑普攻：苦無換位追斬','雙技能同按／互滑：分身包夾、手臂、近身丸、熔遁投擲','雙技能同按／互滑：苦無、換位、黑炎、千鳥貫穿','三面六臂九喇嘛＋兩種不同核心嘅手裏劍','吸收尾獸查克拉嘅須佐＋雷遁巨弓箭']
def key(im):
 im=im.convert('RGBA');w,h=im.size;p=im.load();q=deque([(x,0) for x in range(w)]+[(x,h-1) for x in range(w)]+[(0,y) for y in range(h)]+[(w-1,y) for y in range(h)]);seen=set()
 while q:
  x,y=q.popleft()
  if (x,y) in seen:continue
  seen.add((x,y));r,g,b,a=p[x,y]
  if not(r<38 and g<45 and b<64 and b>=g+3):continue
  p[x,y]=(0,0,0,0)
  for xx,yy in [(x-1,y),(x+1,y),(x,y-1),(x,y+1)]:
   if 0<=xx<w and 0<=yy<h:q.append((xx,yy))
 return im

def cell(im,c,r):
 w,h=im.size;return key(im.crop((round(c*w/4)+5,round(r*h/4)+5,round((c+1)*w/4)-5,round((r+1)*h/4)-5)))
def scaled(im,w):return im.resize((w,round(im.height*w/im.width)),Image.Resampling.BOX).quantize(colors=112,method=Image.Quantize.FASTOCTREE,dither=Image.Dither.NONE).convert('RGBA')
def frame(im):
 im=scaled(im,224);out=Image.new('RGBA',(256,184));out.alpha_composite(im,(16,8));return out
files=sorted(p for p in (R/'images').glob('*.png') if 'corrected' not in p.name)
assets=[]
for i,path in enumerate(files):
 name=path.stem;folder=L/name;folder.mkdir(exist_ok=True)
 if i==8 and (R/'images/09-naruto-ultimate-corrected.png').exists():path=R/'images/09-naruto-ultimate-corrected.png'
 im=Image.open(path).convert('RGBA');entry={'id':name,'title':T[i],'branches':B[i],'source':str(path.relative_to(R)),'size':list(im.size),'layers':[],'review':'已目視檢查；像素改編，非逐格臨摹原作。'}
 scaled(im,768).save(P/f'{name}-pixel.png');entry['pixel']=f'previews/{name}-pixel.png'
 if i<2:assets.append(entry);continue
 if i>=8:
  k=key(im);k.save(folder/'avatar.png');entry['layers'].append(str((folder/'avatar.png').relative_to(R)))
  shots=[]
  for j,zoom in enumerate([1,1.08,1.18]):
   pic=Image.new('RGBA',(960,540),'#101828');layer=k.copy();layer.thumbnail((round(930*zoom),round(515*zoom)),N);pic.alpha_composite(layer,((960-layer.width)//2,(540-layer.height)//2));pic.convert('RGB').save(folder/f'key-{j+1}.png');shots.append(pic.convert('RGB'))
  shots[0].save(P/f'{name}.gif',save_all=True,append_images=shots[1:]+shots[-2::-1],duration=220,loop=0);entry['gif']=f'previews/{name}.gif';entry['animation_note']='奧義主視覺與鏡頭動態；並非完整逐幀戰鬥動畫。';assets.append(entry);continue
 frames=[]
 for j in range(8):
  tile=cell(im,j%4,j//4)
  if i==7 and j==1:
   tile=cell(Image.open(R/'images/05-sasuke-s1.png'),3,0)
  f=frame(tile)
  f.save(folder/f'body-{j+1:02d}.png');frames.append(f);entry['layers'].append(f'layers/{name}/body-{j+1:02d}.png')
 if i==3:frames[-1]=frames[0].copy();frames[-1].save(folder/'body-08.png')
 fx=[]
 for c in range(4):
  effect=cell(im,c,3)
  if i==5 and c in [0,2]:
   px=effect.load()
   for y in range(effect.height):
    for x in range(effect.width):
     r,g,b,a=px[x,y]
     if a and b>r and b>g*1.3:
      px[x,y]=(round(r*.28),round(g*.25),round(b*.3),a)
  effect.save(folder/f'effect-{c+1:02d}.png');fx.append(effect);entry['layers'].append(f'layers/{name}/effect-{c+1:02d}.png')
 if i in [6,7]:
  cut=im.crop((18,round(im.height*.535),im.width-18,round(im.height*.755)))
  if i==7:cut=ImageOps.mirror(cut)
  cut.save(folder/'cutin.png');entry['cutin']=f'layers/{name}/cutin.png'
 else:
  for c in range(4):cell(im,c,2).save(folder/f'branch-{c+1:02d}.png')
 composed=[]
 for j,f in enumerate(frames):
  out=Image.new('RGBA',(768,360),'#101828');char=f.resize((384,276),N);out.alpha_composite(char,(30,65))
  if i==2 and j in [3,4,5]:
   ball=fx[0].copy();ball.thumbnail((90,90),N);out.alpha_composite(ball,(270,155))
  if i==3:
   ball=fx[0].copy();ball.thumbnail((110,110),N)
   if j in [2,3]:out.alpha_composite(ball,(140,75))
   elif j in [4,5,6]:
    trail=fx[2].copy();trail.thumbnail((180,90),N);x=310+(j-4)*140;out.alpha_composite(trail,(x-100,140));out.alpha_composite(ball,(x,125))
   elif j==7:
    burst=fx[3].copy();burst.thumbnail((130,130),N);out.alpha_composite(burst,(610,110))
  if i==4 and j in [3,4,5]:
   effect=fx[1].copy();effect.thumbnail((100,100),N);out.alpha_composite(effect,(265,145))
  ImageDraw.Draw(out).text((24,20),f'{j+1:02d}/08',fill='#cddbf1');composed.append(out.convert('RGB'))
 durations=[130,120,110,100,140,110,130,200]
 if i in [6,7]:
  banner=Image.open(folder/'cutin.png').convert('RGBA');banner.thumbnail((740,180),N);stage=composed[4 if i==6 else 6].convert('RGBA');stage.alpha_composite(banner,((768-banner.width)//2,(360-banner.height)//2));idx=5 if i==6 else 7;composed.insert(idx,stage.convert('RGB'));durations.insert(idx,220)
 composed[0].save(P/f'{name}.gif',save_all=True,append_images=composed[1:],duration=durations,loop=0,disposal=2,optimize=True);entry['gif']=f'previews/{name}.gif'
 sheet=Image.new('RGB',(1024,408),'#101828');d=ImageDraw.Draw(sheet)
 for j,f in enumerate(frames):x=(j%4)*256;y=(j//4)*204;sheet.paste(f,(x,y+20),f);d.text((x+10,y+4),f'{j+1:02d}',fill='white')
 sheet.save(P/f'{name}-frames.png');entry['frames']=f'previews/{name}-frames.png';assets.append(entry)
ledger=json.loads((R/'generation-ledger.json').read_text())
(R/'素材索引.json').write_text(json.dumps({'model':'gpt-image-2.6','assets':assets,'new_requests':len(ledger['attempts']),'public_base_cost_upper_bound_usd':len(ledger['attempts'])*.1},ensure_ascii=False,indent=2))
intro='''# 角色技能圖片成品包

本包為新繪像素美術、技能分支設計與獨立演出預覽，**不包含新技能遊戲程式整合**。人物及特效由 Moflux `gpt-image-2.6` 產生，再作本地去底、像素整理、拆格、配色及動態合成。原圖與處理後PNG均保留。

## 今輪修正

- 九喇嘛改為三面六臂狐形構體、狐足，移除人類鞋履；鳴人位於形態內部，暗核／亮核攻擊清楚區分。
- 須佐駕駛回到額頭內部，改為較修長透光查克拉體，保持巨弓、弓弦及雷箭幾何。
- 千鳥改為胸口高度向前貫穿；螺旋丸保持近身推入，螺旋手裏劍放手後獨立飛行。
- 鳴人投擲第8幀已接回待機；佐助組合特寫左右眼方向已修正。黑炎核心壓暗，避免睇落似普通紫火。

## 操作與平衡規格

|操作|規則|
|---|---|
|短按|不足300ms放手|
|長按|滿300ms蓄力完成，放手施放，可被打斷|
|滑普攻|由技能滑到普攻放手，單獨觸發派生；滑出有效區取消|
|組合技|兩技能按下差≤120ms，或由其中一技滑到另一技放手|
|優先序|組合技＞滑普攻＞長按＞短按，一次操作只出一招|
|鍵盤|K／L主技能；J普攻；K+L組合；按住K或L再按J為派生|
|冷卻|一技10秒、二技12秒，同技分支共享|
|磁遁長按|另扣1奧義點，封替身初定1秒|
|組合技|兩技就緒，扣2奧義點，兩技18秒冷卻；失手不退款|
|組合演出|命中後0.22秒特寫，約1.2秒、3–5擊，保留替身|
|奧義|4點，獨立巨型形態與鏡頭|

以上數值為後續實裝規格，尚未經實戰平衡。組合技名稱、連接方式及封替身時間屬遊戲化改編，唔冒充漫畫既有招式。

## 原作依據

- [因陀羅之矢](https://naruto.fandom.com/wiki/Indra%27s_Arrow)：二手百科已核對漫畫696／疾風傳477；吸收九隻尾獸查克拉，以完全體須佐形成雷遁弓箭。
- [六道・超大玉螺旋手裏劍](https://naruto.fandom.com/wiki/Six_Paths:_Ultra-Big_Ball_Rasenshuriken)：已核對漫畫696／疾風傳477；兩個九喇嘛分身融合成三面六臂，使用尾獸玉與風遁兩種手裏劍。**漫畫未命名，該正式名稱出自遊戲**。
- [千鳥](https://naruto.fandom.com/wiki/Chidori)：掌中聚雷後高速突進貫穿，與千鳥流環身放電分開。
- [熔遁螺旋手裏劍](https://naruto.fandom.com/wiki/Sage_Art:_Lava_Release_Rasenshuriken)：漫畫673／疾風傳424。
- [磁遁螺旋丸](https://naruto.fandom.com/wiki/Sage_Art:_Magnet_Release_Rasengan)：漫畫674／疾風傳424，近身咒印封印，不作普通飛行球。

圖像為依設定重新設計嘅像素改編，並非官方原畫或逐格復刻。參考資料未當成可直接使用嘅美術資產。

'''
md=intro
cards=[]
for a in assets:
 md+='## '+a['title']+'\n\n'+a['branches']+'\n\n!['+a['title']+']('+a['pixel']+')\n\n[高解析原圖]('+a['source']+')'
 if a.get('gif'):md+=' · [GIF]('+a['gif']+')\n\n![動態演出]('+a['gif']+')'
 if a.get('frames'):md+='\n\n![逐幀排圖]('+a['frames']+')'
 if a.get('cutin'):md+='\n\n![獨有特寫]('+a['cutin']+')'
 md+='\n\n'
 if 2<=assets.index(a)<8:
  md+='|特效1|特效2|特效3|特效4|\n|---|---|---|---|\n|'+'|'.join(f'![特效{i}](layers/{a["id"]}/effect-{i:02d}.png)' for i in range(1,5))+'|\n\n'
 cards.append('<article id="'+a['id']+'"><div class="tag">'+('NARUTO' if 'naruto' in a['id'] else 'SASUKE')+'</div><h2>'+html.escape(a['title'])+'</h2><p>'+html.escape(a['branches'])+'</p><img loading="lazy" src="'+a['pixel']+'" alt="'+html.escape(a['title'])+'">'+('<details><summary>播放動作／特寫</summary><img loading="lazy" src="'+a['gif']+'" alt="動態預覽"></details>' if a.get('gif') else '')+'<a href="'+a['source']+'" target="_blank">查看高解析原圖 ↗</a></article>')
md+='''## 交付與檢查

已提供10組美術、6組主技能／組合技動作、2組奧義鏡頭預覽，以及獨立PNG圖層。GIF係圖片演出成品，唔代表已完成遊戲內判定、碰撞與操作實裝。奧義GIF採主視覺鏡頭運動，並非三張新畫姿勢。

仍有美術改編差異：須佐形體與九喇嘛紋樣係像素化重新演繹；部分分身與須佐同格，未拆成骨架可編輯檔。無法保證模型每一條髮絲、勾玉或手指逐格完全符合官方設定。

本輪追加最多12次／US$1.20；實際請求與保存狀態見 `generation-ledger.json`。最終扣費以Moflux帳單為準。提示詞見 `prompts/`；來源與拆層索引見 `素材索引.json`。
'''
(R/'角色技能圖片成品.md').write_text(md)
css='''*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:#080d16;color:#e9edf4;font:16px -apple-system,BlinkMacSystemFont,"PingFang TC",sans-serif}header,main,footer{max-width:1180px;margin:auto;padding:40px 24px}header{padding-top:70px}small,.tag{font:12px monospace;letter-spacing:.17em;color:#8ea6c9}h1{font-size:clamp(32px,5vw,60px);margin:18px 0;line-height:1.12}header p,article p,footer{color:#aab8ce;line-height:1.8}nav{display:flex;gap:10px;flex-wrap:wrap;margin-top:28px}a,summary{color:#b6dcff}nav a,.download{padding:11px 16px;border:1px solid #34445c;border-radius:6px;text-decoration:none}main{display:grid;grid-template-columns:1fr 1fr;gap:26px;padding-top:0}article{padding:22px;border:1px solid #25344b;border-radius:10px;background:#101828;min-width:0}h2{font-size:23px;line-height:1.4}img{display:block;width:100%;height:auto;image-rendering:pixelated;border-radius:5px;margin:18px 0}article>a{font-size:14px}summary{cursor:pointer;padding:14px 0;border-top:1px solid #2c3b52}footer{font-size:13px;border-top:1px solid #26354a} @media(max-width:760px){main{grid-template-columns:1fr}header{padding-top:38px}}'''
page='<!doctype html><html lang="zh-HK"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>鳴人 × 佐助｜像素技能美術</title><meta name="description" content="六道鳴人與輪迴眼佐助像素技能美術：多分支動作、組合技特寫與終結之谷奧義。"><style>'+css+'</style></head><body><header><small>SHIPPUDEN / PIXEL ART COLLECTION</small><h1>鳴人 × 佐助<br>招式嘅力量，睇得見。</h1><p>六道鳴人與輪迴眼佐助。短按、長按、滑普攻、雙技能組合與終結之谷奧義。<br>按《疾風傳》能力設定重畫，獨立呈現人物、投擲物與特寫。此頁係美術成品展示，並非可玩遊戲。</p><nav><a href="#03-naruto-s1">鳴人技能</a><a href="#05-sasuke-s1">佐助技能</a><a href="#07-naruto-combo">組合技特寫</a><a href="#09-naruto-ultimate">終結之谷奧義</a><a href="角色技能圖片成品.md">Markdown 驗收檔</a></nav></header><main>'+''.join(cards)+'</main><footer>非官方同人像素美術。角色與原作權利歸各權利人。本輪圖像經 Moflux gpt-image-2.6 產生及本地修整。<br>原作依據、遊戲化改編、圖片細節限制及資產索引請參閱 Markdown。未加入音樂。</footer></body></html>'
(R/'index.html').write_text(page);(R/'.nojekyll').touch()
print('Packaged',len(assets),'art groups.')
