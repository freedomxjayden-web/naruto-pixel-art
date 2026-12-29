"""Package generated boards, derived pixel previews and review-only animations.

Never creates missing artwork or calls a model. Original generated PNGs remain
unaltered. Derived GIFs are timing studies, not in-game validation.
"""
from pathlib import Path
from collections import deque
import json, re
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'output/imagegen/skill-review'
NEAREST = Image.Resampling.NEAREST


def cutout(image):
    image = image.convert('RGBA')
    w,h=image.size
    px=image.load()
    seeds=[]
    for x in range(w):seeds.extend([(x,0),(x,h-1)])
    for y in range(h):seeds.extend([(0,y),(w-1,y)])
    queue=deque(seeds);seen=set()
    while queue:
        x,y=queue.popleft()
        if (x,y) in seen:continue
        seen.add((x,y))
        r,g,b,a=px[x,y]
        # Only edge-connected navy background; do not erase enclosed eyes,
        # clothing shadows, black flames or internal Susanoo markings.
        if not (r<43 and g<50 and b<68 and b>=r):continue
        px[x,y]=(0,0,0,0)
        if x:queue.append((x-1,y))
        if x<w-1:queue.append((x+1,y))
        if y:queue.append((x,y-1))
        if y<h-1:queue.append((x,y+1))
    return image


def crop_cell(image,col,row,cols=4,rows=4):
    w,h=image.size
    box=(round(col*w/cols)+5,round(row*h/rows)+5,
         round((col+1)*w/cols)-5,round((row+1)*h/rows)-5)
    return cutout(image.crop(box))


def pixelize(image,width):
    small=image.resize((width,round(image.height*width/image.width)),Image.Resampling.BOX)
    return small.quantize(colors=96,method=Image.Quantize.FASTOCTREE,dither=Image.Dither.NONE).convert('RGBA')


manifest=json.loads((OUT/'素材索引.json').read_text())
ledger=json.loads((OUT/'generation-ledger.json').read_text())
notes={}
notesfile=OUT/'visual-review.json'
if notesfile.exists():notes=json.loads(notesfile.read_text())

for asset in manifest['assets']:
    name=asset['id'];path=OUT/'images'/f'{name}.png'
    if not path.exists():continue
    revision=OUT/'images'/f'{name}-revision.png'
    if revision.exists():
        asset['superseded_image']=f'images/{name}.png'
        path=revision
    original=Image.open(path).convert('RGBA');original.load()
    asset['image']=str(path.relative_to(OUT))
    asset['status']='generated_needs_user_review'
    asset['actual_size']=list(original.size)
    asset['issues']=notes.get(name,[])
    preview=pixelize(original,768)
    preview.save(OUT/'previews'/f'{name}-pixel.png',optimize=True)
    asset['pixel_preview']=f'previews/{name}-pixel.png'
    folder=OUT/'layers'/name;folder.mkdir(exist_ok=True)
    asset['layers']=[]
    if 'model' in name:
        for row in range(2):
            for col in range(2):
                tile=crop_cell(original,col,row,2,2)
                target=folder/f'view-{row*2+col+1:02d}.png';tile.save(target,optimize=True)
                asset['layers'].append(str(target.relative_to(OUT)))
        continue
    if 'ultimate' in name:
        for row in range(3):
            tile=crop_cell(original,0,row,1,3)
            target=folder/f'key-{row+1:02d}.png';tile.save(target,optimize=True)
            asset['layers'].append(str(target.relative_to(OUT)))
        asset['animation_status']='three_key_compositions_only'
        continue
    frames=[];landmarks=[]
    for index in range(8):
        tile=crop_cell(original,index%4,index//4)
        # Shared cell transform, never per-frame bounding-box normalisation.
        tile=pixelize(tile,192)
        frame=Image.new('RGBA',(224,176));frame.alpha_composite(tile,((224-tile.width)//2,16))
        target=folder/f'frame-{index+1:02d}.png';frame.save(target,optimize=True)
        asset['layers'].append(str(target.relative_to(OUT)))
        bbox=frame.getbbox();landmarks.append({'frame':index+1,'alpha_bounds':list(bbox) if bbox else None,
          'foot_anchor':None,'hand_anchor':None,'status':'measured_bounds_only_manual_landmarks_pending'})
        frames.append(frame)
    sheet=Image.new('RGB',(224*4,200*2),'#101828');draw=ImageDraw.Draw(sheet)
    for index,frame in enumerate(frames):
        x=(index%4)*224;y=(index//4)*200
        sheet.paste(frame,(x,y+20),frame);draw.text((x+10,y+5),f'{index+1:02d}',fill='#cbdcf4')
    sheet.save(OUT/'previews'/f'{name}-frames.png')
    asset['frame_sheet']=f'previews/{name}-frames.png'
    if 'combo' in name:
        target=folder/'cutin.png';cutout(original.crop((0,original.height//2,original.width,original.height*3//4))).save(target)
        asset['cutin']=str(target.relative_to(OUT));asset['layers'].append(asset['cutin'])
    else:
        for col in range(4):
            target=folder/f'branch-key-{col+1:02d}.png';crop_cell(original,col,2).save(target)
            asset['layers'].append(str(target.relative_to(OUT)))
    for col in range(4):
        target=folder/f'effect-{col+1:02d}.png';crop_cell(original,col,3).save(target)
        asset['layers'].append(str(target.relative_to(OUT)))
    if name=='04-naruto-s2':
        # Build a second motion study from the GENERATED isolated projectile.
        # The projectile is separate from the empty-hand body cells.
        projectile=cutout(Image.open(folder/'effect-01.png')).convert('RGBA')
        bbox=projectile.getbbox()
        if bbox:projectile=projectile.crop(bbox)
        projectile.thumbnail((100,100),NEAREST)
        fly=[]
        for index in range(16):
            canvas=Image.new('RGBA',(640,220),'#101828')
            f=frames[min(7,index//2)]
            canvas.alpha_composite(f,(20,25))
            angle=index*45
            ball=projectile.rotate(angle,NEAREST,expand=True)
            if index<8:
                # Study-only hand landmarks; production gameplay landmarks
                # require the final cleaned character art.
                points=[None,(88,105),(89,83),(98,68),(158,96),(170,96),(166,96),(132,96)]
                pos=points[index//2]
                if pos:
                    canvas.alpha_composite(ball,(round(pos[0]-ball.width/2),round(pos[1]-ball.height/2)))
            elif index<14:
                x=170+(index-8)*62
                canvas.alpha_composite(ball,(round(x-ball.width/2),round(110-ball.height/2)))
            else:
                burst=Image.open(folder/'effect-04.png').convert('RGBA')
                burst.thumbnail((150,150),NEAREST)
                canvas.alpha_composite(burst,(465,35))
            fly.append(canvas.convert('RGB'))
        fly[0].save(OUT/'previews'/f'{name}-projectile.gif',save_all=True,append_images=fly[1:],
                    duration=85,loop=0,disposal=2,optimize=True)
        asset['projectile_preview']=f'previews/{name}-projectile.gif'
    # Sequential authored pictures only; no fabricated inbetween frames.
    gif=[]
    for frame in frames:
        canvas=Image.new('RGBA',(448,352),'#101828')
        canvas.alpha_composite(frame.resize((448,352),NEAREST))
        gif.append(canvas.convert('RGB'))
    durations=[140,130,120,90,150,110,130,210]
    if 'combo' in name:
        contact=4 if name.startswith('07') else 6
        banner=Image.open(folder/'cutin.png').convert('RGBA')
        banner.thumbnail((448,160),NEAREST)
        closeup=gif[contact].convert('RGBA')
        closeup.alpha_composite(banner,((448-banner.width)//2,(352-banner.height)//2))
        gif.insert(contact+1,closeup.convert('RGB'))
        durations.insert(contact+1,220)
    gif[0].save(OUT/'previews'/f'{name}.gif',save_all=True,append_images=gif[1:],
                duration=durations,loop=0,disposal=2,optimize=True)
    asset['preview']=f'previews/{name}.gif';asset['frame_count']=8
    asset['animation_status']='derived_storyboard_timing_study_not_runtime_animation'
    asset['landmarks']=landmarks

manifest['status']='generated_review_draft'
manifest['charged_requests_sent']=len(ledger['attempts'])
manifest['currency_verified']=True;manifest['currency']='USD'
manifest['account_price_verified']=False
manifest['cost_upper_bound_submitted']=round(len(ledger['attempts'])*.1,2)
(OUT/'素材索引.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')

mdpath=OUT/'角色技能圖片驗收.md'
basepath=OUT/'design-source.md'
if not basepath.exists():basepath.write_text(mdpath.read_text())
md=basepath.read_text()
start=md.index('## 已確認技能總表')
md='''# 角色技能圖片驗收

> **新生成圖片驗收稿**。使用 Moflux `gpt-image-2.6`，透過隨附 imagegen CLI 產生；人物及特效均為本輪新圖。原圖、像素整理版、分鏡GIF、拆分圖層一併保留。
> **未整合遊戲**；GIF屬分鏡節奏預覽，不代表已完成遊戲內動畫或手工逐幀清稿。需要修正嘅地方列喺每張卡下面，唔標作已驗收。

## 製作狀態

- 網絡及依賴已恢復：專用 Python 環境已安裝 openai、Pillow；SSL採用系統信任憑證，未關閉驗證。
- API 已確認有指定模型權限；實際輸出尺寸見素材索引，未假設一定符合請求尺寸。
- 公開價目：基價US$0.10／次；模型列在GPT-Promote組，公開倍率0.5。帳戶最終扣費尚未核對，成本只列上限估算。
- 本輪生成狀態及次數以[請求紀錄](generation-ledger.json)為準；上限12次／US$1.20，停用自動重試。
- [素材索引](素材索引.json)包含原圖、衍生圖、實際尺寸及待修項目；[全部提示詞](prompts/jobs.jsonl)保留製作要求。

'''+md[start:]
md=md.replace('|未生成；[提示詞]', '|已生成；[提示詞]')
for asset in manifest['assets']:
    name=asset['id']
    if not asset.get('image'):continue
    source=asset['image']
    content=f"\n\n![{asset['title']}]({source})\n\n[原始生成圖]({source}) · [像素整理版](previews/{name}-pixel.png)"
    if asset.get('preview'):content+=f" · [逐幀排圖]({asset['frame_sheet']})\n\n![動態分鏡預覽]({asset['preview']})"
    if asset.get('cutin'):content+=f"\n\n![專屬特寫]({asset['cutin']})"
    if asset.get('projectile_preview'):content+=f"\n\n![人物與獨立投射物分層示意]({asset['projectile_preview']})\n\n以上投擲GIF係拆層時序示意，手部對位尚需按最終清稿微調。"
    if 'model' not in name and 'ultimate' not in name:
        content+='\n\n|獨立特效1|獨立特效2|獨立特效3|獨立特效4|\n|---|---|---|---|\n'
        content+='|'+'|'.join(f'![特效{i}](layers/{name}/effect-{i:02d}.png)' for i in range(1,5))+'|'
    issues=asset.get('issues',[])
    content+='\n\n**實際檢查／待修**：'+('；'.join(issues) if issues else '圖片已生成並可開啟；造型、動作及原作一致性仍待人工逐卡確認。')
    content+='\n\n透明拆層為邊緣連通去底，保留內部深色衣服及黑炎；非原生分層檔，可能有同色背景殘留，未當成已可直接上線嘅精修素材。'
    if 'model' in name:
        marker='## 逐招驗收卡'
        md=md.replace(marker,f"### {asset['title']}圖片\n"+content+'\n\n'+marker,1)
    else:
        marker=f"[產圖提示詞](prompts/{name}.txt)"
        md=md.replace('**狀態：未生成圖片；未驗收。** '+marker,'**狀態：已生成驗收稿；未經使用者接受。** '+marker+content,1)
md=md.replace('|待真正產圖|','|已生成，見本卡原圖與拆層|')
md=md.replace('|待逐幀清稿後製作|','|已提供分鏡GIF；正式逐幀清稿尚待完成|')
md=md.replace('|待生成、拆層及去底檢查|','|已拆層去底；細節待精修驗收|')
md=md.replace('|待按實際圖片量測；不填虛構數值|','|已量測alpha外框；手部／腳底人工錨點仍待定稿|')
md=md.replace('報價幣別及帳戶組別未核實前不送付費請求。','已核對公開USD報價及模型適用組別；帳戶最終扣費待查。')
md=md.replace('SDK自動重試必須停用','本輪SDK自動重試已停用')
md=md.replace('JSONL只係工作清單，不係一鍵自動批准12次生圖。`素材索引.json`保留實際生成狀態，尚未生成嘅圖片路徑為null，沒有假圖片連結。','`素材索引.json`記錄實際生成狀態及已存在嘅圖片連結；修改意見唔會被清空。')
md=md.replace('本包共有10份文字提示詞與一份`jobs.jsonl`。','本包有10份首輪提示詞及2份修訂提示詞；首輪工作清單為`jobs.jsonl`，實際後八張追加要求見`remaining-jobs.jsonl`，修訂見`revisions.jsonl`。')
md=md.replace('與此模型尺寸能力仍待核實。','與此模型尺寸能力仍待核實。')
md=md.replace('此前列表顯示gpt-image-2.6，但帳戶適用價、幣別及此模型尺寸能力仍待核實。','已核對模型權限、公開基價US$0.10／次及GPT-Promote倍率0.5；本輪請求1536×1024，實際全部回傳1448×1086，拆格按實際尺寸處理。最終帳戶扣費待核對。')
md=md.replace('未通過圖片檢查','未通過圖片檢查')
md=md.replace('## 產圖預算、交付檢查',f"## 產圖預算、交付檢查\n\n本輪實際送出 **{len(ledger['attempts'])} 次請求**，已保存 **{sum(a['status']=='saved' for a in ledger['attempts'])} 張PNG**（包含兩張修訂前版本）。按基價上限估算 **US${len(ledger['attempts'])*.1:.2f}**；若帳戶按公開優惠倍率0.5計則為US${len(ledger['attempts'])*.05:.2f}。此為估算，唔係帳單實扣證明。預算次數已用完，不自動再產圖。")
mdpath.write_text(md)
print('Packaged',sum(bool(a.get('image')) for a in manifest['assets']),'generated boards with review assets.')
