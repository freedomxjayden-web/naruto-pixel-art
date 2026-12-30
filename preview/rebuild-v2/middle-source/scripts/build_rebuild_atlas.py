"""Extract reviewed new sprite sheets; original generated PNGs remain untouched."""
from pathlib import Path
from PIL import Image, ImageDraw
from collections import deque, Counter
from statistics import median
import json
R=Path('output/imagegen/rebuild-v2');O=Path('public/assets/rebuild-v2');O.mkdir(exist_ok=True)
P=R/'review';P.mkdir(exist_ok=True)
N=Image.Resampling.NEAREST

def key(im):
 im=im.convert('RGBA');bg=Counter(im.convert('RGB').get_flattened_data()).most_common(1)[0][0]
 # A broad dark-blue key removed Sasuke's trousers. Match the actual backdrop.
 data=[]
 for r,g,b,a in im.get_flattened_data():
  data.append((0,0,0,0) if max(abs(r-bg[0]),abs(g-bg[1]),abs(b-bg[2]))<=9 else (r,g,b,a))
 im.putdata(data)
 return im

def bands(im,cols,rows):
 """Use actual foreground row bands because model layouts have uneven row padding."""
 keyed=key(im);w,h=keyed.size;alpha=keyed.getchannel('A');counts=[sum(v>0 for v in alpha.crop((0,y,w,y+1)).get_flattened_data()) for y in range(h)]
 groups=[];start=None
 for y,n in enumerate(counts+[0]):
  if n>max(5,w*.005) and start is None:start=y
  elif n<=max(5,w*.005) and start is not None:
   if y-start>h*.04:groups.append((start,y))
   start=None
 if len(groups)!=rows:
  groups=[(round(r*h/rows),round((r+1)*h/rows)) for r in range(rows)]
 result=[]
 for r,(top,bottom) in enumerate(groups):
  row=[]
  for c in range(cols):
   # Include sword tips that extend beyond nominal cells; isolate the intended connected figure.
   x0=max(0,round(c*w/cols-w/cols*.24));x1=min(w,round((c+1)*w/cols+w/cols*.24))
   tile=keyed.crop((x0,max(0,top-3),x1,min(h,bottom+3)))
   px=tile.load();tw,th=tile.size;visited=set();components=[]
   for yy in range(th):
    for xx in range(tw):
     if (xx,yy) in visited or px[xx,yy][3]==0:continue
     stack=[(xx,yy)];visited.add((xx,yy));part=[]
     while stack:
      x,y=stack.pop();part.append((x,y))
      for dx,dy in [(1,0),(-1,0),(0,1),(0,-1),(1,1),(-1,-1),(1,-1),(-1,1)]:
       nx,ny=x+dx,y+dy
       if 0<=nx<tw and 0<=ny<th and (nx,ny) not in visited and px[nx,ny][3]:visited.add((nx,ny));stack.append((nx,ny))
     if len(part)>8:components.append(part)
   nominal=(c+.5)*w/cols-x0
   valid=[part for part in components if abs(sum(x for x,y in part)/len(part)-nominal)<w/cols*.52]
   part=max(valid or components,key=len) if components else []
   out=Image.new('RGBA',tile.size)
   if part:
    xs=[x for x,y in part];ys=[y for x,y in part];box=(min(xs),min(ys),max(xs)+1,max(ys)+1)
    # Keep main connected character, plus close detached fine details only.
    op=out.load()
    for component in components:
     if component is part or len(component)<35 and all(box[0]-4<=x<=box[2]+4 and box[1]-4<=y<=box[3]+4 for x,y in component):
      for x,y in component:op[x,y]=px[x,y]
   row.append(out)
  result.append(row)
 return result

def foot(tile):
 b=tile.getbbox();px=tile.load();widths=[]
 if b[3]-b[1] < (b[2]-b[0])*.82:return (b[0]+b[2])/2
 for y in range(max(b[1],b[3]-max(4,round((b[3]-b[1])*.06))),b[3]):
  for x in range(b[0],b[2]):
   if px[x,y][3]:widths.append(x)
 return median(widths) if widths else (b[0]+b[2])/2

def frame(tile,scale):
 b=tile.getbbox();anchor=foot(tile);im=tile.crop(b);im=im.resize((max(1,round(im.width*scale)),max(1,round(im.height*scale))),N)
 out=Image.new('RGBA',(256,192));x=round(96-(anchor-b[0])*scale);y=176-im.height
 if im.width<=248:x=max(4,min(252-im.width,x))
 if x<0 or x+im.width>256 or y<0:raise ValueError(f'Clipped sprite: {im.size} at {x},{y}')
 out.alpha_composite(im,(x,y));return out

all_meta={}
for char in ['naruto','sasuke']:
 clips={};sources={}
 def add(name,tiles,scale,source):
  normalized=[frame(t,scale) for t in tiles]
  if char=='sasuke':
   # Lighten only the existing low-saturation lilac shirt palette; leave dark
   # hair/trousers, saturated purple rope and warm skin untouched.
   for tile in normalized:
    recolored=[]
    for r,g,b,a in tile.get_flattened_data():
     if a and 75<r<205 and 70<g<205 and b>r and b>g and max(r,g,b)-min(r,g,b)<58:
      value=min(228,round((r+g+b)/3*.78+64));recolored.append((value-5,value-2,value+3,a))
     else:recolored.append((r,g,b,a))
    tile.putdata(recolored)
  clips[name]=normalized;sources[name]=source
 path=R/'images'/f'{char}-normals-123.png'
 if path.exists():
  rows=4 if char=='naruto' else 3;tiles=bands(Image.open(path),8,rows)
  scale=112/median(t.getbbox()[3]-t.getbbox()[1] for t in [tiles[0][0],tiles[0][7],tiles[-1][0],tiles[-1][7]])
  mapping=[0,2,3] if char=='naruto' else [0,1,2]
  for i,row in enumerate(mapping):add(f'a{i+1}',tiles[row],scale,path.name)
 path=R/'images'/f'{char}-normals-45.png'
 if path.exists():
  tiles=bands(Image.open(path),8,2);scale=112/median(t.getbbox()[3]-t.getbbox()[1] for t in [tiles[0][0],tiles[0][7],tiles[1][0],tiles[1][7]])
  for i in range(2):add(f'a{i+4}',tiles[i],scale,path.name)
 path=R/'images'/f'{char}-locomotion.png'
 if path.exists():
  tiles=bands(Image.open(path),4,4);scale=112/median(t.getbbox()[3]-t.getbbox()[1] for t in tiles[0]+tiles[1])
  add('idle',[tiles[0][1],tiles[0][3],tiles[0][1],tiles[0][1]],scale,path.name)
  add('turn',tiles[1],scale,path.name);add('move',tiles[2]+tiles[3],scale,path.name)
 path=R/'images'/f'{char}-reactions.png'
 if path.exists():
  tiles=bands(Image.open(path),4,4);scale=112/median(t.getbbox()[3]-t.getbbox()[1] for t in tiles[0])
  for name,row in [('hitstun',0),('launched',1),('knockdown',2),('wakeup',3)]:add(name,tiles[row],scale,path.name)
 if not clips:continue
 meta={'version':2,'cellWidth':256,'cellHeight':192,'anchorX':96,'anchorY':176,'bodyHeight':112,'clips':{},'newDrawing':True,'review':'New generated keyframes locally keyed, rooted at contact foot. Clip sources retained; not a claim of official frame-perfect reproduction.'}
 atlas=Image.new('RGBA',(256*8,192*len(clips)))
 for row,(name,frames) in enumerate(clips.items()):
  meta['clips'][name]={'row':row,'count':len(frames),'source':sources[name]}
  sequence=[]
  for j,f in enumerate(frames):
   atlas.alpha_composite(f,(j*256,row*192));bg=Image.new('RGBA',(512,384),'#101828');bg.alpha_composite(f.resize((512,384),N));sequence.append(bg.convert('RGB'))
  duration=[100]*len(frames) if name=='move' else [80,70,65,60,95,70,90,120][:len(frames)]
  sequence[0].save(P/f'{char}-{name}.gif',save_all=True,append_images=sequence[1:],duration=duration,loop=0,disposal=2)
 atlas.save(O/f'{char}-atlas.png');(O/f'{char}-atlas.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2));all_meta[char]=meta
 contact=Image.new('RGB',(1024,120*len(clips)),'#101828');draw=ImageDraw.Draw(contact)
 for row,(name,frames) in enumerate(clips.items()):
  draw.text((8,row*120+3),name,fill='#cbd5e1')
  for j,f in enumerate(frames):contact.paste(f.resize((128,96),N),(j*128,row*120+20),f.resize((128,96),N))
 contact.save(P/f'{char}-new-clips.png')
 print(char,{name:len(frames) for name,frames in clips.items()})
(P/'new-clips.json').write_text(json.dumps(all_meta,ensure_ascii=False,indent=2))
