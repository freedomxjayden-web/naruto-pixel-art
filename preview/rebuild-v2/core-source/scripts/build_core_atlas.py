"""Build core-preview sprites non-destructively from inspected generated sheets.

Navy backgrounds are keyed by distance to the actual dominant backdrop, never
by a broad dark-blue threshold (which destroys black trousers). Magenta sheets
use a chroma key, including enclosed gaps. Original images remain unchanged.
"""
from pathlib import Path
from collections import Counter
from statistics import median
import json
from PIL import Image, ImageDraw

ROOT=Path('output/imagegen/rebuild-v2')
OUT=Path('public/assets/core-v3');OUT.mkdir(parents=True,exist_ok=True)
REVIEW=ROOT/'review/core-v3';REVIEW.mkdir(parents=True,exist_ok=True)
CELL=(256,192);ANCHOR=(112,176);BODY=112

def keyed(path):
    im=Image.open(path).convert('RGBA')
    bg=Counter(im.convert('RGB').get_flattened_data()).most_common(1)[0][0]
    magenta=bg[0]>180 and bg[1]<90 and bg[2]>180
    data=[]
    for r,g,b,a in im.get_flattened_data():
        remove=(min(r,b)>150 and g<min(r,b)*.6 and abs(r-b)<100) if magenta else max(abs(r-bg[0]),abs(g-bg[1]),abs(b-bg[2]))<=9
        if remove:data.append((0,0,0,0))
        elif magenta and r>g+45 and b>g+45 and abs(r-b)<80 and r>90:
            # Despill low-intensity magenta fringes without deleting dark rods.
            data.append((min(r,g+20),g,min(b,g+30),a))
        else:data.append((r,g,b,a))
    im.putdata(data)
    return im

def tiles(name,cols,rows):
    path=ROOT/'images'/f'{name}.png'
    im=keyed(path);w,h=im.size;result=[]
    for row in range(rows):
        frames=[]
        for col in range(cols):
            tile=im.crop((round(col*w/cols),round(row*h/rows),round((col+1)*w/cols),round((row+1)*h/rows)))
            # Remove isolated background residue, retain all substantial disconnected
            # anatomy within the cell instead of discarding detached feet or weapons.
            px=tile.load();seen=set();parts=[]
            for y in range(tile.height):
                for x in range(tile.width):
                    if (x,y) in seen or not px[x,y][3]:continue
                    stack=[(x,y)];seen.add((x,y));part=[]
                    while stack:
                        xx,yy=stack.pop();part.append((xx,yy))
                        for dx,dy in [(1,0),(-1,0),(0,1),(0,-1),(1,1),(-1,-1),(1,-1),(-1,1)]:
                            nx,ny=xx+dx,yy+dy
                            if 0<=nx<tile.width and 0<=ny<tile.height and (nx,ny) not in seen and px[nx,ny][3]:
                                seen.add((nx,ny));stack.append((nx,ny))
                    if len(part)>=15:parts.append(part)
            if not parts:raise ValueError(f'Empty {name} {row}:{col}')
            main=max(parts,key=len);xs=[p[0] for p in main];ys=[p[1] for p in main]
            box=(min(xs)-12,min(ys)-12,max(xs)+12,max(ys)+12)
            out=Image.new('RGBA',tile.size);op=out.load()
            for part in parts:
                if part is main or all(box[0]<=x<=box[2] and box[1]<=y<=box[3] for x,y in part):
                    for x,y in part:op[x,y]=px[x,y]
            frames.append(out)
        result.append(frames)
    return result

clips={};sources={}
def add(name,frames,scale,source):
    normalized=[]
    for tile in frames:
        box=tile.getbbox();assert box
        alpha=tile.getchannel('A');h=box[3]-box[1]
        # Both sole contacts define the floor. Very wide prone bodies use their center.
        if h<(box[2]-box[0])*.7:anchor=(box[0]+box[2])/2
        else:
            points=[x for y in range(max(box[1],box[3]-max(3,round(h*.045))),box[3]) for x in range(box[0],box[2]) if alpha.getpixel((x,y))]
            anchor=(min(points)+max(points))/2
        sprite=tile.crop(box).resize((max(1,round((box[2]-box[0])*scale)),max(1,round(h*scale))),Image.Resampling.NEAREST)
        x=round(ANCHOR[0]-(anchor-box[0])*scale);y=ANCHOR[1]-sprite.height
        if x<2 or x+sprite.width>CELL[0]-2 or y<2:raise ValueError(f'Clipping {name} {sprite.size} @ {x},{y}')
        out=Image.new('RGBA',CELL);out.alpha_composite(sprite,(x,y));normalized.append(out)
    clips[name]=normalized;sources[name]=source

name='naruto-core-grab-v3';a=tiles(name,4,4);scale=BODY/median(t.getbbox()[3]-t.getbbox()[1] for t in a[0])
add('idle',[a[0][0],a[0][1]],scale,name)
for clip,row in [('guard',0),('dash',1),('punch',2),('finish',3)]:add(clip,a[row],scale,name)

for name in ['naruto-core-staff-v3','naruto-core-middle-v3','naruto-core-beast-v3']:
    if not (ROOT/'images'/f'{name}.png').exists():continue
    a=tiles(name,4,4)
    # Use recovered guard frames, not overhead rod height or held-energy bounds.
    guards=[a[r][0] for r in range(4)] if 'beast' not in name else [a[0][0],a[1][0]]
    if 'staff' in name:guards=[a[0][0],a[1][0],a[2][-1],a[3][0]]
    scale=BODY/median(t.getbbox()[3]-t.getbbox()[1] for t in guards)
    names=['staff_thrust','staff_sweep','staff_slam','upper'] if 'staff' in name else ['jab','elbow','kick','palm'] if 'middle' in name else ['throw','throw_large','magnet','boil']
    for row,clip in enumerate(names):add(clip,a[row],scale,name)

for suffix in ['locomotion','reactions']:
    name=f'naruto-{suffix}';a=tiles(name,4,4)
    scale=BODY/median(t.getbbox()[3]-t.getbbox()[1] for t in a[0])
    if suffix=='locomotion':
        add('move',a[2]+a[3],scale,name);add('turn',a[1],scale,name)
    else:
        for clip,row in [('hitstun',0),('launched',1),('knockdown',2),('wakeup',3)]:add(clip,a[row],scale,name)

# These boards intentionally contain tucked airborne and deep crouching poses.
# A shared anatomical reference scale preserves their shorter silhouette.
for name,names in [
    ('naruto-core-air-v4',['jump','air_punch','air_kick','air_finish']),
    ('naruto-core-low-v4',['low_thrust','low_sweep','low_press','dash_palm']),
]:
    if (ROOT/'images'/f'{name}.png').exists():
        a=tiles(name,4,4)
        scale=112/240
        for row,clip in enumerate(names):add(clip,a[row],scale,name)

# The generated rod tips cross nominal cell edges and became a one-pixel
# fragment after reduction. Restore the physical shaft in the PNG, under the
# existing hands/body. This is a local weapon cleanup, not a runtime FX line.
staff_paths={
 'low_thrust':[((78,148),(202,125)),((80,142),(210,132)),((106,137),(240,130)),((80,157),(208,139))],
 'low_sweep':[((72,156),(202,143)),((36,146),(169,158)),((101,158),(241,147)),((73,160),(207,151))],
 'low_press':[((79,108),(190,57)),((85,101),(190,49)),((76,96),(230,173)),((75,158),(207,149))],
}
for name,paths in staff_paths.items():
    if name not in clips:continue
    for index,(start,end) in enumerate(paths):
        under=Image.new('RGBA',CELL);d=ImageDraw.Draw(under)
        d.line([start,end],fill='#59586d',width=5);d.line([start,end],fill='#090b14',width=4)
        under.alpha_composite(clips[name][index]);clips[name][index]=under

atlas=Image.new('RGBA',(CELL[0]*8,CELL[1]*len(clips)))
meta={'version':3,'cellWidth':256,'cellHeight':192,'anchorX':112,'anchorY':176,'bodyHeight':112,'clips':{},'hands':{},'generatedImages':True,'reviewApproved':False}
contact=Image.new('RGB',(1024,len(clips)*116),'#101828');draw=ImageDraw.Draw(contact)
for row,(name,frames) in enumerate(clips.items()):
    meta['clips'][name]={'row':row,'count':len(frames),'source':sources[name]+'.png'}
    meta['hands'][name]=[]
    draw.text((4,row*116+2),name,fill='#e9d49c');gif=[]
    for col,f in enumerate(frames):
        atlas.alpha_composite(f,(col*256,row*192))
        small=f.resize((128,96),Image.Resampling.NEAREST);contact.paste(small,(col*128,row*116+16),small)
        bg=Image.new('RGBA',(512,384),'#101828');bg.alpha_composite(f.resize((512,384),Image.Resampling.NEAREST));gif.append(bg.convert('RGB'))
        b=f.getbbox();assert b and b[3]==176 and b[0]>0 and b[2]<256
        points=[];px=f.load()
        for yy in range(b[1]+round((b[3]-b[1])*.05),b[1]+round((b[3]-b[1])*.75)):
            for xx in range(b[0],b[2]):
                r,g,bb,alpha=px[xx,yy]
                if alpha and r>150 and g>95 and bb>75 and .58<bb/r<.85 and .65<g/r<.92:points.append((xx,yy))
        if points:
            right=max(x for x,y in points);chosen=[(x,y) for x,y in points if x>=right-4]
            hand=[round(median(x for x,y in chosen))-ANCHOR[0],round(median(y for x,y in chosen))-ANCHOR[1]]
        else:hand=[24,-66]
        meta['hands'][name].append(hand)
    # Contact sequences are a review tool, not actual gameplay timing.
    gif[0].save(REVIEW/f'{name}.gif',save_all=True,append_images=gif[1:],duration=130,loop=0,disposal=2)
atlas.save(OUT/'naruto.png');(OUT/'naruto.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2))
contact.save(REVIEW/'contact.png')
print('CORE_ATLAS',len(clips),'clips',sum(len(x) for x in clips.values()),'frames; review flag remains false until visual inspection')
