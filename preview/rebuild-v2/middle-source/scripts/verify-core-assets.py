"""Verify actual alpha pixels, rather than only trusting atlas metadata."""
import json
from pathlib import Path
from PIL import Image

root=Path('public/assets/core-v3')
meta=json.loads((root/'naruto.json').read_text())
assert meta['reviewApproved'] is True
im=Image.open(root/'naruto.png').convert('RGBA')
assert im.size==(2048,len(meta['clips'])*192)
count=0
for name,clip in meta['clips'].items():
    for col in range(clip['count']):
        f=im.crop((col*256,clip['row']*192,(col+1)*256,(clip['row']+1)*192))
        box=f.getbbox()
        assert box and box[0]>0 and box[1]>0 and box[2]<256 and box[3]==176,(name,col,box)
        pixels=[p for p in f.get_flattened_data() if p[3]]
        assert len(pixels)>220,(name,col,'empty silhouette')
        assert sum(r<80 and g<80 and b<90 for r,g,b,a in pixels)>70,(name,col,'missing dark costume')
        assert not any(r>g+45 and b>g+45 and abs(r-b)<80 and r>90 for r,g,b,a in pixels),(name,col,'magenta contamination')
        count+=1
print(f'PASS {count} actual PNG frames: nonempty alpha, full bounds, fixed floor, dark costume, no magenta backdrop.')
fx=Image.open(root/'effects.png').convert('RGBA');assert fx.size==(1024,2048)
for row in range(8):
    for col in range(4):
        tile=fx.crop((col*256,row*256,(col+1)*256,(row+1)*256));b=tile.getbbox()
        assert b and b[0]>0 and b[1]>0 and b[2]<256 and b[3]<256
        if row in [1,6]:assert sum(a>0 and r<75 and g<75 and bb<90 for r,g,bb,a in tile.get_flattened_data())>500,'preserve dark energy core'
print('PASS 32 generated FX frames: isolated alpha, no clipping, preserved dark cores.')
rod_row=meta['clips']['low_thrust']['row']
rod=im.crop((512,rod_row*192,768,(rod_row+1)*192))
assert sum(rod.getpixel((x,y))[3]>0 and max(rod.getpixel((x,y))[:3])<125 for x in range(200,239) for y in range(125,143))>55,'extended black staff must survive keying'
sroot=Path('public/assets/rebuild-v2');sm=json.loads((sroot/'sasuke-atlas.json').read_text());assert sm['reviewApproved']
simage=Image.open(sroot/'sasuke-atlas.png').convert('RGBA');sframes=0
for name,clip in sm['clips'].items():
    for col in range(clip['count']):
        tile=simage.crop((col*256,clip['row']*192,(col+1)*256,(clip['row']+1)*192));b=tile.getbbox()
        assert b and b[0]>=0 and b[2]<=256 and b[3]==176,(name,col,'Sasuke clipping')
        assert sum(a>0 and max(r,g,bb)<115 for r,g,bb,a in tile.get_flattened_data())>75,(name,col,'dark limbs retained')
        sframes+=1
print(f'PASS restored staff protrusion and {sframes} Sasuke full-body frames.')
