"""Existing-pose timing comparison, not a newly drawn animation or gameplay capture."""
from pathlib import Path
import json
from PIL import Image, ImageDraw

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'output/imagegen/rebuild-v2/review/palm-timing'
OUT.mkdir(parents=True,exist_ok=True)
meta=json.loads((ROOT/'public/assets/core-v3/naruto.json').read_text())
atlas=Image.open(ROOT/'public/assets/core-v3/naruto.png').convert('RGBA')
poses=json.loads(Path('/private/tmp/palm-poses.json').read_text())

def frame(name,index):
    row=meta['clips'][name]['row']
    return atlas.crop((index*256,row*192,(index+1)*256,(row+1)*192))

images=[]
for i,new in enumerate(poses):
    t=i/60
    old=0 if t<.13 else 1 if t<.25 else 2 if t<.32 else 3
    canvas=Image.new('RGBA',(800,300),'#101828');d=ImageDraw.Draw(canvas)
    d.text((18,12),'V5: original pose timing',fill='#adb9cb')
    d.text((418,12),'Study: planted / drive / contact / recover',fill='#ffe099')
    for x,name,index in [(0,'dash_palm',old),(400,new['name'],new['index'])]:
        sprite=frame(name,index).resize((384,288),Image.Resampling.NEAREST)
        canvas.alpha_composite(sprite,(x,0))
        d.line((x+16,264,x+380,264),fill='#34445a')
    d.text((18,280),f'{t:.3f}s | Pose timing only; no world movement or hit effects.',fill='#a7b4c7')
    images.append(canvas.convert('RGB'))
images[15].save(OUT/'contact-comparison.png')
for name,delay in [('normal',17),('slow',67)]:
    images[0].save(OUT/f'{name}.gif',save_all=True,append_images=images[1:]+[images[-1]]*12,duration=delay,loop=0)

ledger=ROOT/'output/imagegen/rebuild-v2/generation-ledger.json'
data=json.loads(ledger.read_text());data['paid_requests_paused']=True
attempt=data['attempts'][-1]
assert attempt['id']=='naruto-rasengan-master-v6'
attempt['review_status']='rejected'
attempt['review_note']='Output is a single 358x358 knee-raised pose; requested 4x3 sequence absent. Not integrated.'
ledger.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
print('Saved pose timing comparison; failed generated image rejected; paid requests paused.')
