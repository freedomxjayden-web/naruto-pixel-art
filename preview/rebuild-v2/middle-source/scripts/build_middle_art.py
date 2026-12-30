"""Extract real image frames, then apply explicit local anatomy cleanup.

The API's .png suffix does not imply PNG bytes: the palm source is a 12-frame
GIF. Preserve it and decode every frame. No generated intermediate poses.
"""
from pathlib import Path
import json
from PIL import Image,ImageDraw,ImageSequence

ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/'output/imagegen/rebuild-v2/images'
OUT=ROOT/'public/assets/middle-v7';OUT.mkdir(parents=True,exist_ok=True)
REVIEW=ROOT/'output/imagegen/rebuild-v2/review/middle-v7';REVIEW.mkdir(parents=True,exist_ok=True)
MAGENTA=(255,0,255,255)

def clear(image,points):
    ImageDraw.Draw(image).polygon(points,fill=MAGENTA)

def key(image):
    data=[]
    for r,g,b,a in image.get_flattened_data():
        if r>140 and b>140 and g<min(r,b)*.65 and abs(r-b)<105:data.append((0,0,0,0))
        elif r>g+45 and b>g+45 and abs(r-b)<85:
            data.append((min(r,g+15),g,min(b,g+20),a))
        else:data.append((r,g,b,a))
    image.putdata(data);return image

sheet=Image.open(SOURCE/'naruto-middle-chain-cleanup-v7.png').convert('RGBA')
assert sheet.size==(1448,1086)
source=[]
for row in range(3):
    for col in range(6):
        source.append(sheet.crop((round(col*1448/6),row*362,round((col+1)*1448/6),(row+1)*362)))

# Remove a duplicate lower front forearm while retaining the guard/striking arm.
for index in [0,3,5,6]:
    clear(source[index],[(145,148),(151,145),(156,152),(147,164),(140,180),(199,185),(210,145)])
# One extra fist under the raised rear elbow: restore the gold coat pixels.
patch=ImageDraw.Draw(source[4]);patch.polygon([(77,131),(89,133),(93,148),(86,157),(76,146)],fill='#eeb55b')
patch.line([(77,132),(82,147),(88,153)],fill='#b57b37',width=2)

# Author the folded contact forearm over the existing image. The elbow, not the
# fist, is the foremost joint. Keep the original shoulder, head, coat and legs.
elbow=source[9]
clear(elbow,[(146,110),(172,112),(183,152),(160,170),(145,153)])
d=ImageDraw.Draw(elbow)
d.polygon([(102,111),(118,113),(171,136),(170,148),(158,151),(121,130),(102,127)],fill='#171b20')
d.polygon([(105,114),(119,117),(166,137),(166,144),(157,146),(121,126),(105,124)],fill='#d69c4f')
d.polygon([(106,114),(121,117),(164,136),(157,139),(120,122),(106,122)],fill='#ffdc83')
d.polygon([(162,136),(143,116),(132,119),(130,129),(156,147),(167,143)],fill='#171b20')
d.polygon([(157,136),(142,121),(135,122),(135,127),(157,141),(162,140)],fill='#404346')
d.polygon([(143,116),(136,110),(127,111),(124,116),(129,123),(137,125),(145,122)],fill='#241b21')
d.polygon([(140,117),(135,113),(129,114),(128,117),(132,121),(138,122),(142,120)],fill='#f0c090')

palm_source=Image.open(SOURCE/'naruto-rasengan-master-v6.png')
assert palm_source.format=='GIF' and palm_source.n_frames==12
palms=[f.convert('RGBA') for f in ImageSequence.Iterator(palm_source)]
for index in [8,9]:
    # The stray third fist lies in the empty gap below the real striking arm.
    clear(palms[index],[(214,176),(206,193),(200,209),(208,221),(264,226),(264,175)])

def normalize(im,scale,root):
    im=key(im.copy());sprite=im.resize((round(im.width*scale),round(im.height*scale)),Image.Resampling.NEAREST)
    out=Image.new('RGBA',(256,192));out.alpha_composite(sprite,(round(112-root[0]*scale),round(176-root[1]*scale)))
    return out

clips={name:[normalize(source[row*6+i],112/286,(120,328)) for i in range(6)] for row,name in enumerate(['middle_jab','middle_elbow','middle_kick'])}
clips['middle_palm']=[normalize(im,112/318,(179,337)) for im in palms]
# Manually inspected palm coordinates on the source, before normalization.
hand_points={
 'middle_jab':[(163,128),(177,161),(213,147),(226,119),(180,119),(157,120)],
 'middle_elbow':[(155,120),(184,157),(172,124),(135,117),(181,127),(174,136)],
 'middle_kick':[(168,127),(169,116),(169,116),(169,116),(168,116),(197,156)],
 'middle_palm':[(224,157),(231,178),(237,190),(242,197),(237,216),(244,218),(317,152),(333,150),(315,154),(315,155),(273,204),(237,227)],
}
atlas=Image.new('RGBA',(1536,960));meta={'version':1,'reviewApproved':False,'cellWidth':256,'cellHeight':192,'anchorX':112,'anchorY':176,'bodyHeight':112,'clips':{},'sourceFormats':{'palm':'GIF / 12 frames','chain':'PNG / 6x3 cells'},'localEdits':['duplicate forearm removal','folded elbow contact repaint']}
board=Image.new('RGB',(1536,960),'#101828')
offset=0
for name,frames in clips.items():
    entries=[]
    for i,frame in enumerate(frames):
        col=(offset+i)%6;row=(offset+i)//6;atlas.alpha_composite(frame,(col*256,row*192));board.paste(frame,(col*256,row*192),frame)
        scale=112/318 if name=='middle_palm' else 112/286;root=(179,337) if name=='middle_palm' else (120,328)
        h=hand_points[name][i]
        entries.append({'x':col*256,'y':row*192,'hand':[round((h[0]-root[0])*scale),round((h[1]-root[1])*scale)]})
        frame.save(REVIEW/f'{name}-{i:02}.png')
    meta['clips'][name]=entries;offset+=len(frames)
atlas.save(OUT/'naruto.png');(OUT/'naruto.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n')
board.save(REVIEW/'contact.png')
print('Prepared',offset,'actual image poses; review flag false pending inspection.')
