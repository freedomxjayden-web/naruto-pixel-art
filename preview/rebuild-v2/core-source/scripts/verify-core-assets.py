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
