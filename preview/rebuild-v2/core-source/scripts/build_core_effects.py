"""Key and tile a generated FX atlas. No procedural effect artwork is generated."""
from pathlib import Path
import json
from PIL import Image,ImageDraw
root=Path('output/imagegen/rebuild-v2')
p=root/'images/naruto-core-effects-v4.png'
im=Image.open(p).convert('RGBA');data=[]
for r,g,b,a in im.get_flattened_data():
    remove=min(r,b)>165 and g<min(r,b)*.55 and abs(r-b)<65
    data.append((0,0,0,0) if remove else (r,g,b,a))
im.putdata(data)
# Remove magenta spill only on silhouette-edge pixels. Purple interior energy
# remains intact; black core pixels must never be mistaken for the backdrop.
px=im.load();corrections=[]
for y in range(1,im.height-1):
    for x in range(1,im.width-1):
        r,g,b,a=px[x,y]
        if a and r>g+15 and b>g+15 and any(px[x+dx,y+dy][3]==0 for dx,dy in [(1,0),(-1,0),(0,1),(0,-1)]):
            corrections.append((x,y,(min(r,g+14),g,min(b,g+35),a)))
for x,y,color in corrections:px[x,y]=color
out=Image.new('RGBA',(1024,2048));names=['rasengan','bijuu','lava','magnet','impact','steam','orb','arm']
review=root/'review/core-v3';review.mkdir(exist_ok=True)
manifest={}
for row,name in enumerate(names):
    tiles=[im.crop((round(c*im.width/4),round(row*im.height/8),round((c+1)*im.width/4),round((row+1)*im.height/8))) for c in range(4)]
    bounds=[t.getbbox() for t in tiles];assert all(bounds)
    scale=min(224/max(b[2]-b[0] for b in bounds),224/max(b[3]-b[1] for b in bounds))
    previews=[]
    for col,(tile,box) in enumerate(zip(tiles,bounds)):
        sprite=tile.crop(box);sprite=sprite.resize((round(sprite.width*scale),round(sprite.height*scale)),Image.Resampling.NEAREST)
        cell=Image.new('RGBA',(256,256));cell.alpha_composite(sprite,((256-sprite.width)//2,(256-sprite.height)//2))
        out.alpha_composite(cell,(col*256,row*256))
        bg=Image.new('RGBA',(256,256),'#101828');bg.alpha_composite(cell);previews.append(bg.convert('RGB'))
    previews[0].save(review/f'fx-{name}.gif',save_all=True,append_images=previews[1:],duration=85,loop=0,disposal=2)
    manifest[name]={'row':row,'count':4,'source':p.name}
Path('public/assets/core-v3').mkdir(exist_ok=True)
out.save('public/assets/core-v3/effects.png')
Path('public/assets/core-v3/effects.json').write_text(json.dumps({'clips':manifest,'generatedArtwork':True,'reviewApproved':False},indent=2))
bg=Image.new('RGBA',out.size,'#101828');bg.alpha_composite(out);bg.convert('RGB').save(review/'fx-contact.png')
print('32 generated FX frames keyed; review flag false pending inspection')
