from pathlib import Path
from PIL import Image,ImageOps
import json,shutil
R=Path('output/imagegen/skill-final');O=Path('public/assets/final');O.mkdir(exist_ok=True)
N=Image.Resampling.NEAREST
names=['03-naruto-s1','04-naruto-s2','05-sasuke-s1','06-sasuke-s2','07-naruto-combo','08-sasuke-combo']
for name in names:
 sheet=Image.new('RGBA',(192*8,160))
 for j in range(8):
  im=Image.open(R/'layers'/name/f'body-{j+1:02d}.png').convert('RGBA');box=im.getbbox()
  if box:
   im=im.crop(box);im=im.resize((round(im.width*104/im.height),104),N);sheet.alpha_composite(im,(j*192+80-im.width//2,148-im.height))
 sheet.save(O/f'{name}.png')
for char,source in [('naruto','07-naruto-combo'),('sasuke','08-sasuke-combo')]:
 shutil.copy(R/'layers'/source/'cutin.png',O/f'{char}_combo_cutin.png')
 ult='09-naruto-ultimate' if char=='naruto' else '10-sasuke-ultimate'
 im=Image.open(R/'layers'/ult/'avatar.png');im.thumbnail((960,720),N);im.save(O/f'{char}_avatar.png')
 shutil.copy(R/'images'/('09-naruto-ultimate-corrected.png' if char=='naruto' else '10-sasuke-ultimate.png'),O/f'{char}_ult_cutin.png')
 # Derive a matching portrait from the head and shoulders of the first skill frame.
 im=Image.open(R/'layers'/('03-naruto-s1' if char=='naruto' else '05-sasuke-s1')/'body-01.png').convert('RGBA');box=im.getbbox();im=im.crop(box);im=im.crop((im.width*.22,0,im.width*.85,im.height*.52));im=ImageOps.fit(im,(192,192),method=N);bg=Image.new('RGBA',im.size,'#342519' if char=='naruto' else '#251d38');bg.alpha_composite(im);bg.convert('RGB').save(O/f'{char}_portrait.png')
print('Integrated six animation strips, four cut-ins and two avatars')
