"""GIFs reconstructed from the actual fixed-step game simulation, not screen recordings."""
from pathlib import Path
import json
from PIL import Image,ImageDraw
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'output/imagegen/rebuild-v2/review/middle-v7'
records=json.loads((OUT/'simulation.json').read_text())
meta=json.loads((ROOT/'public/assets/middle-v7/naruto.json').read_text())
atlas=Image.open(ROOT/'public/assets/middle-v7/naruto.png').convert('RGBA')
foe_meta=json.loads((ROOT/'public/assets/rebuild-v2/sasuke-atlas.json').read_text())
foe_atlas=Image.open(ROOT/'public/assets/rebuild-v2/sasuke-atlas.png').convert('RGBA')
fx=Image.open(ROOT/'public/assets/core-v3/effects.png').convert('RGBA')
SCALE=1.85;FLOOR=300

def paste(canvas,sprite,x,z,anchor=(112,176),flip=False):
    if flip:sprite=sprite.transpose(Image.Transpose.FLIP_LEFT_RIGHT);anchor=(sprite.width-anchor[0],anchor[1])
    sprite=sprite.resize((round(sprite.width*SCALE),round(sprite.height*SCALE)),Image.Resampling.NEAREST)
    canvas.alpha_composite(sprite,(round(x-anchor[0]*SCALE),round(FLOOR-z*SCALE-anchor[1]*SCALE)))

frames=[]
for r in records:
    canvas=Image.new('RGBA',(820,350),'#101828');d=ImageDraw.Draw(canvas)
    cam=(r['x']+r['foe']['x'])/2
    ax=410+(r['x']-cam)*SCALE;bx=410+(r['foe']['x']-cam)*SCALE
    d.line((24,FLOOR+2,796,FLOOR+2),fill='#425268',width=2)
    entry=meta['clips'][r['pose']['name']][r['pose']['index']]
    body=atlas.crop((entry['x'],entry['y'],entry['x']+256,entry['y']+192))
    paste(canvas,body,ax,r['z'])
    f=r['foe'];state=f['state']
    if state=='launched':
        name='hitstun' if f['fold'] and f['timer']<.075 else 'launched'
        index=1 if name=='hitstun' else 0 if f['vz']>150 else 1 if f['vz']>10 else 3 if f['vz']<-150 else 2
    elif state=='hitstun':name='hitstun';index={'high':0,'body':1,'low':2,'slash':3}[f['reaction']]
    elif state in ['knockdown','dead']:name='knockdown';index=min(3,int(f['timer']/.6*4))
    elif state=='wakeup':name='wakeup';index=min(3,int(f['timer']/.24*4))
    else:name='idle';index=0
    clip=foe_meta['clips'][name];index=min(clip['count']-1,index)
    enemy=foe_atlas.crop((index*256,clip['row']*192,(index+1)*256,(clip['row']+1)*192))
    paste(canvas,enemy,bx,f['z'],anchor=(foe_meta['anchorX'],foe_meta['anchorY']),flip=True)
    if r['attacking'] and r['step']==4 and .055<=r['timer']<.43:
        h=entry['hand'];col=int(r['time']*12)%4
        energy=fx.crop((col*256,0,(col+1)*256,256)).resize((66,66),Image.Resampling.NEAREST)
        canvas.alpha_composite(energy,(round(ax+(h[0]+6)*SCALE-33),round(FLOOR+(h[1]-r['z'])*SCALE-33)))
    for p in r['particles']:
        col=min(3,int(p['life']/p['maxLife']*4));size=round(p['size']*1.15)
        image=fx.crop((col*256,4*256,(col+1)*256,5*256)).resize((size,size),Image.Resampling.NEAREST)
        canvas.alpha_composite(image,(round(410+(p['x']-cam)*SCALE-size/2),round(FLOOR-p['z']*SCALE-size/2)))
    d=ImageDraw.Draw(canvas);d.text((20,14),'JAB > ELBOW > KICK > RASENGAN | actual simulation reconstruction',fill='#ffe0a0')
    d.text((20,324),f"{r['time']:.2f}s | {r['hits']} hits | {r['damage']} damage | {r['pose']['name']}:{r['pose']['index']}",fill='#c2cede')
    frames.append(canvas.convert('RGB'))
for name,duration in [('normal',17),('slow',67)]:
    frames[0].save(OUT/f'{name}.gif',save_all=True,append_images=frames[1:],duration=duration,loop=0)
frames[62].save(OUT/'combat-contact.png')
print('Rendered simulation previews, normal / quarter speed.')
