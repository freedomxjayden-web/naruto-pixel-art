"""Editable, layered move studies built from supplied character art.

Character key poses are restored/rearticulated from the original paintings;
the energy, trail and contact sheets are newly drawn pixel by pixel. No model
generation or external images are used. These are approval studies, not a claim
that every pose has been repainted from scratch.
"""
import base64
import json
import math
from PIL import Image, ImageDraw
from prepare_character_art import ASSETS, OUT, ROOT, SIZE, ANCHOR, NEAREST, keyed, lean, crouch, n_idle, s_idle, s_attack

COUNT = 8


def strip(name, frames):
    sheet = Image.new("RGBA", (frames[0].width*len(frames), frames[0].height))
    for i, frame in enumerate(frames):
        sheet.alpha_composite(frame, (i*frame.width, 0))
    sheet.save(OUT / f"{name}.png", optimize=True)


def point(cx, cy, r, angle):
    return (round(cx+math.cos(angle)*r), round(cy+math.sin(angle)*r))


def sphere(phase, gold=False, radius=21):
    im = Image.new("RGBA", (96, 96))
    p = im.load()
    cx, cy = 48, 48
    palette = [(12,48,99), (16,98,156), (35,159,208), (94,217,240), (184,247,255), (248,255,255)]
    if gold:
        palette = [(86,45,18), (150,81,22), (207,133,34), (247,189,61), (255,228,135), (255,255,225)]
    # A hard pixel silhouette, shaded hemisphere and crossed spiral currents.
    for y in range(cy-radius-3, cy+radius+4):
        for x in range(cx-radius-3, cx+radius+4):
            dx, dy = x-cx, y-cy
            rr = math.hypot(dx, dy)
            if rr > radius+2:
                continue
            if rr > radius:
                p[x,y] = (*palette[2], 100)
                continue
            angle = math.atan2(dy, dx)
            swirl = math.sin(angle*3.0+rr*0.48-phase*math.tau)
            cross = math.sin(angle*2.0-rr*0.40+phase*math.tau)
            light = 1-rr/radius
            level = min(4, max(0, int(light*2.6+1+(swirl>0.55)*1.4+(cross>0.88))))
            if rr < radius*0.23:
                level = 5
            p[x,y] = (*palette[level], 255)
    d = ImageDraw.Draw(im)
    for k in range(3):
        points = []
        for j in range(25):
            a = phase*math.tau+k*math.tau/3+j*0.15
            points.append((round(48+math.cos(a)*(radius+3)), round(48+math.sin(a)*(radius+3)*0.48)))
        d.line(points, fill=(*palette[4], 230), width=1)
    for k in range(5):
        x,y = point(48,48,radius+7+(k%2)*3,phase*math.tau+k*math.tau/5)
        d.rectangle((x,y,x+1,y+1), fill=(*palette[4], 220))
    if gold:
        for k in range(6):
            x,y = point(48,48,radius*0.68,k*math.tau/6+phase*0.8)
            d.line([(x-2,y-1),(x+1,y-1),(x+1,y+2),(x+3,y+2)], fill="#362d25", width=2)
    return im


def wind_shuriken(phase, lava=False):
    im = Image.new("RGBA", (128,128))
    d = ImageDraw.Draw(im)
    colors = ("#7c2d12", "#fb6b22", "#ffde89") if lava else ("#167aab", "#88e8fa", "#efffff")
    for k in range(4):
        a = phase*math.tau+k*math.tau/4
        for length, width, color in [(54,12,colors[0]),(49,8,colors[1]),(43,3,colors[2])]:
            points = [point(64,64,15,a-0.7), point(64,64,length,a+0.16),
                      point(64,64,length-10,a+0.27), point(64,64,16,a+0.6)]
            d.polygon(points, fill=color)
    ball = sphere(phase, lava, 18)
    im.alpha_composite(ball,(16,16))
    return im


def trail(phase, gold=False):
    im = Image.new("RGBA", (128,64))
    d = ImageDraw.Draw(im)
    color = (255,208,94) if gold else (115,229,255)
    for k in range(8):
        y = 12+k*6
        length = 18+(k*19+int(phase*50))%83
        d.line([(116-length,y+int(math.sin(phase*math.tau+k)*3)),(119,y)], fill=(*color, 45+k%3*30), width=1+k%2)
    for k in range(3):
        pts = [(x,round(32+math.sin(x*0.075-phase*math.tau+k*2)*6*(x/128))) for x in range(18,124)]
        d.line(pts, fill=(*color, 80+k*25), width=1)
    return im


def impact(phase, violet=False):
    im = Image.new("RGBA", (160,160))
    d = ImageDraw.Draw(im)
    color = (192,145,255) if violet else (120,233,255)
    r = 8+phase*55
    alpha = round(255*(1-phase)**0.7)
    if phase < 0.5:
        for k in range(12):
            a = k*math.tau/12
            d.polygon([point(80,80,r*0.25,a-0.3),point(80,80,r*(1.2+(k%3)*0.18),a),
                       point(80,80,r*0.25,a+0.3)], fill=(248,255,255,alpha))
    d.ellipse((80-r,80-r*0.7,80+r,80+r*0.7),outline=(*color,alpha),width=max(1,round(5*(1-phase))))
    for k in range(18):
        a = k*2.4
        x,y = point(80,80,r*(0.8+(k%4)*0.13),a)
        d.rectangle((x,y,x+2,y+2),fill=(*color,alpha))
    return im


def lightning(phase, slash=False):
    im = Image.new("RGBA", SIZE)
    d = ImageDraw.Draw(im)
    if slash:
        pts = [point(92,100,54,a) for a in [(-1.8+phase*1.5)+j*0.047 for j in range(51)]]
        d.line(pts, fill=(107,140,203,100),width=9)
        d.line(pts, fill=(206,236,255,220),width=4)
        d.line(pts, fill=(255,255,255,255),width=1)
    else:
        for k in range(7):
            a = phase*2.0+k*math.tau/7
            pts = []
            for j in range(7):
                r = 3+j*4
                x,y = point(125,106,r,a+(0.22 if (j+k)%2 else -0.22))
                pts.append((x,y))
            d.line(pts,fill=(63,151,238,150),width=4)
            d.line(pts,fill=(191,244,255,255),width=1)
        d.ellipse((120,101,130,111),fill="#f4ffff")
    return im


def throw_poses():
    source = Image.open(ASSETS / "naruto_sheet_skills.jpg")
    w,h = source.size
    # Cell-local coordinates in the source sheet's 512x288 reference space.
    landmarks = [(52,61,135),(52,56,135),(52,56,135),(48,59,135),(48,59,135)]
    erase = [(13,76,45,107),(5,23,48,67),(0,40,40,83),(66,58,103,111),None]
    hands = [(35,103),(28,70),(25,80),(65,88),(88,83)]
    result, anchors = [],[]
    for i,(cx,top,foot) in enumerate(landmarks):
        cell = keyed(source.crop((round(i*w/5),0,round((i+1)*w/5),h//2)))
        if erase[i]:
            x0,y0,x1,y1 = erase[i]
            ImageDraw.Draw(cell).rectangle((round(x0*w/512),round(y0*h/288),round(x1*w/512),round(y1*h/288)),fill=(0,0,0,0))
        scale = 104/((foot-top)*h/288)
        cell = cell.resize((round(cell.width*scale),round(cell.height*scale)),NEAREST)
        pos = (round(80-cx*w/512*scale),round(148-foot*h/288*scale))
        frame = Image.new("RGBA",SIZE)
        frame.alpha_composite(cell,pos)
        hx,hy=hands[i]
        hand=(round(pos[0]+hx*w/512*scale),round(pos[1]+hy*h/288*scale))
        # Restore a small open palm at the cleaned wrist; the energy stays separate.
        d=ImageDraw.Draw(frame)
        x,y=hand
        if erase[i]:
            d.polygon([(x-4,y),(x-3,y-4),(x,y-5),(x+4,y-2),(x+4,y+1),(x,y+3)],fill="#553b2b")
            d.polygon([(x-3,y),(x-2,y-3),(x,y-4),(x+3,y-1),(x+2,y+1),(x,y+2)],fill="#f8d593")
            d.line([(x,y-3),(x+2,y-1)],fill="#fff0bd",width=1)
        # Match the golden trousers in the supplied idle design.
        px=frame.load()
        for yy in range(111,140):
            for xx in range(32,130):
                r,g,b,a=px[xx,yy]
                if a and r<115 and g<98 and b<92 and r>=b:
                    shade=(r+g+b)//3
                    px[xx,yy]=(min(255,116+shade*2),min(232,68+shade*2),min(135,23+shade),a)
        result.append(frame)
        anchors.append((x,y-13))
    # Contact is frame 4; later frames show empty hands and the extended follow-through.
    frames = [n_idle[0],result[0],result[1],lean(result[1],12),result[4],lean(result[4],-7),lean(result[4],-3),n_idle[0]]
    hx,hy=anchors[1]
    a=math.radians(12)
    rotated=(round(80+(hx-80)*math.cos(a)+(hy-102)*math.sin(a)),round(102-(hx-80)*math.sin(a)+(hy-102)*math.cos(a)))
    ball_anchors=[None,anchors[0],anchors[1],rotated,None,None,None,None]
    return frames,ball_anchors,(anchors[4][0],anchors[4][1]+13)


throw,hand_anchors,release_hand=throw_poses()
slash_contact=s_attack[0].copy()
px=slash_contact.load()
for y in range(120):
    for x in range(96,SIZE[0]):
        r,g,b,a=px[x,y]
        if a and r>140 and g>160 and b>175:
            px[x,y]=(0,0,0,0)
slash=[s_idle[0],crouch(s_idle[0],6),lean(crouch(s_idle[0],9),13),lean(slash_contact,12),
       slash_contact,lean(slash_contact,-12),crouch(s_idle[0],4),s_idle[0]]
def clean_chidori(frame):
    result=frame.copy()
    px=result.load()
    for y in range(SIZE[1]):
        for x in range(SIZE[0]):
            r,g,b,a=px[x,y]
            if a and ((b>140 and b>r+15) or (x>119 and y<117)):
                px[x,y]=(0,0,0,0)
    return result

thrust=[s_idle[0],crouch(s_idle[0],7),lean(crouch(s_idle[0],12),12),s_idle[5],
        lean(clean_chidori(s_attack[5]),6),clean_chidori(s_attack[5]),lean(clean_chidori(s_attack[5]),-6),s_idle[0]]
chidori_hands=[None,None,(97,111),(106,98),(111,84),(113,87),(114,90),None]

for name,frames in [("naruto_throw",throw),("sasuke_slash",slash),("sasuke_chidori",thrust)]:
    strip(name,frames)
effects={
    "rasengan":[sphere(i/COUNT) for i in range(COUNT)],
    "magnet_rasengan":[sphere(i/COUNT,True) for i in range(COUNT)],
    "rasenshuriken":[wind_shuriken(i/COUNT) for i in range(COUNT)],
    "lava_shuriken":[wind_shuriken(i/COUNT,True) for i in range(COUNT)],
    "chakra_trail":[trail(i/COUNT) for i in range(COUNT)],
    "gold_trail":[trail(i/COUNT,True) for i in range(COUNT)],
    "rasengan_impact":[impact(i/(COUNT-1)) for i in range(COUNT)],
    "chidori_impact":[impact(i/(COUNT-1),True) for i in range(COUNT)],
    "chidori_charge":[lightning(i/COUNT) for i in range(COUNT)],
    "sword_arc":[lightning(i/COUNT,True) for i in range(COUNT)],
}
for name,frames in effects.items():
    strip(name,frames)
meta={"frames":COUNT,"cellWidth":192,"cellHeight":160,"releaseFrame":4,
      "handAnchors":hand_anchors,"releaseAnchor":release_hand,
      "chidoriHands":chidori_hands,
      "provenance":"Character poses adapted and locally repainted from supplied art; energy layers newly drawn procedurally. No external or model-generated images."}
(OUT / "move_studies.json").write_text(json.dumps(meta,indent=2)+"\n")

review=ROOT / "output/move-studies"
review.mkdir(parents=True,exist_ok=True)
stages=["READY","GATHER","LOAD","WIND-UP","RELEASE","FOLLOW","SETTLE","READY"]
for name,frames in [("naruto-throw",throw),("sasuke-slash",slash),("sasuke-chidori",thrust)]:
    sheet=Image.new("RGB",(384*4,360*2),"#111a2a")
    d=ImageDraw.Draw(sheet)
    for i,frame in enumerate(frames):
        x,y=(i%4)*384,(i//4)*360
        composite=frame.copy()
        if name=="naruto-throw" and hand_anchors[i]:
            orb=sphere(i/COUNT,radius=12)
            hx,hy=hand_anchors[i]
            composite.alpha_composite(orb,(hx-48,hy-48))
        if name=="sasuke-chidori" and 2<=i<=6:
            hx,hy=chidori_hands[i]
            composite.alpha_composite(effects["chidori_charge"][i],(hx-125,hy-106))
        if name=="sasuke-slash" and 3<=i<=5:
            composite.alpha_composite(effects["sword_arc"][i])
        sheet.paste(composite.resize((384,320),NEAREST),(x,y+28),composite.resize((384,320),NEAREST))
        d.text((x+16,y+12),f"{i+1:02d}  {stages[i]}",fill="#d1e5ff")
    sheet.save(review / f"{name}-frames.png")


def data(path):
    return "data:image/png;base64,"+base64.b64encode(path.read_bytes()).decode()


names=["naruto_throw","sasuke_slash","sasuke_chidori",*effects]
embedded={name:data(OUT/f"{name}.png") for name in names}
payload=json.dumps({"assets":embedded,"meta":meta},separators=(",",":"))
html='''<!doctype html><html lang="zh-HK"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>角色動作・首輪預覽</title><style>
*{box-sizing:border-box}body{margin:0;background:#080e19;color:#dce8fb;font:15px system-ui,-apple-system,sans-serif}main{max-width:1180px;margin:auto;padding:38px 24px}small{color:#9bafd0;letter-spacing:.16em}h1{font-size:30px;margin:12px 0}p{color:#a9bcd8;line-height:1.7}nav{display:flex;gap:8px;flex-wrap:wrap;margin:22px 0}button,select{border:1px solid #344461;background:#121e31;color:#dce8fb;border-radius:8px;padding:10px 15px;font:inherit;cursor:pointer}button[aria-pressed=true]{background:#284566;border-color:#83cfff}canvas{width:100%;display:block;background:#101a2b;image-rendering:pixelated;border:1px solid #283a56;border-radius:12px}.controls{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:16px 0}.controls label{color:#b8c9e1}input{accent-color:#83cfff}#frame{min-width:120px;font-variant-numeric:tabular-nums}#strip{margin-top:22px;border-radius:6px}footer{font-size:13px;color:#8ca1bf;margin-top:24px;line-height:1.8}</style>
<main><small>CHARACTER MOTION STUDIES / 01</small><h1>先睇動作，再定張力。</h1><p>鳴人投擲、佐助斬擊與千鳥。人物、手上能量、飛行物、尾跡及命中分層。<br>呢度刻意放慢，方便檢查蓄勢、放手及收招；遊戲戰鬥數值維持原有設定。</p>
<nav><button data-move="throw" aria-pressed="true">鳴人・投擲螺旋丸</button><button data-move="slash" aria-pressed="false">佐助・斬擊</button><button data-move="chidori" aria-pressed="false">佐助・千鳥</button></nav>
<canvas id="scene" width="1120" height="380" aria-label="分層動作預覽"></canvas>
<div class="controls"><button id="play">暫停</button><button id="step">下一幀</button><label>速度 <select id="speed"><option value="0.5">0.5×</option><option value="1" selected>1×</option><option value="1.5">1.5×</option></select></label><label><input id="effects" type="checkbox" checked>能量及特效</label><label><input id="anchors" type="checkbox">腳底／手部錨點</label><span id="frame"></span></div>
<canvas id="strip" width="1536" height="190" aria-label="八幀人物動作排圖"></canvas>
<footer>首輪製作方式：沿用現有角色造型，拆分、調整及局部重繪關鍵姿勢；能量、尾跡與命中效果為新增圖片。<br>呢份係代表招式預覽，未將全部人物圖重新繪製。放手後球體由獨立圖層飛行，角色圖片唔包含飛行球。</footer></main>
<script>const DATA=__PAYLOAD__;
const images={};let ready=0;for(const [k,v] of Object.entries(DATA.assets)){const im=new Image();im.onload=()=>{ready++;};im.src=v;images[k]=im;}
const scene=document.querySelector('#scene'),ctx=scene.getContext('2d'),strip=document.querySelector('#strip'),sctx=strip.getContext('2d');
let move='throw',playing=true,time=0,last=0;const stages=['準備','聚力','蓄勢','揮臂','放手／命中姿勢','順勢','收招','站穩'];const times=[0,.25,.52,.78,.95,1.08,1.3,1.55,1.85];
function tile(c,key,i,x,y,w,h){const im=images[key];if(!im?.complete)return;const sw=im.naturalWidth/8,sh=im.naturalHeight;c.imageSmoothingEnabled=false;c.drawImage(im,Math.min(7,Math.max(0,i))*sw,0,sw,sh,Math.round(x),Math.round(y),w??sw,h??sh);}
function grid(c,w,h){c.clearRect(0,0,w,h);c.fillStyle='#101a2b';c.fillRect(0,0,w,h);c.strokeStyle='#1b2a40';c.lineWidth=1;for(let x=0;x<w;x+=32){c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke();}c.fillStyle='#17283b';c.fillRect(0,310,w,70);c.fillStyle='#48617d';c.fillRect(0,310,w,1);}
function frameAt(t){for(let i=0;i<8;i++)if(t<times[i+1])return i;return 7;}
function render(){if(ready<Object.keys(DATA.assets).length)return;const cycle=2.6,t=time%cycle,i=frameAt(t),ef=Math.floor(t*14)%8,on=document.querySelector('#effects').checked;grid(ctx,1120,380);const key=move==='throw'?'naruto_throw':move==='slash'?'sasuke_slash':'sasuke_chidori';
const root=move==='throw'?260:340+Math.min(1,Math.max(0,(t-.78)/.2))*80;const scale=2;tile(ctx,key,i,root-160,310-296,384,320);
if(on&&move==='throw'){const hand=DATA.meta.handAnchors[i];if(hand&&t<.95)tile(ctx,'rasengan',ef,root+(hand[0]-80)*2-48,310+(hand[1]-148)*2-48,96,96);if(t>=.95&&t<1.60){const progress=(t-.95)/.65,[rx,ry]=DATA.meta.releaseAnchor,startX=root+(rx-80)*2,x=startX+progress*(855-startX),y=310+(ry-148)*2;tile(ctx,'chakra_trail',ef,x-165,y-38,170,76);tile(ctx,'rasengan',ef,x-48,y-48,96,96);}if(t>=1.60&&t<2.1)tile(ctx,'rasengan_impact',Math.min(7,Math.floor((t-1.60)/.5*8)),855-112,310+(DATA.meta.releaseAnchor[1]-148)*2-112,224,224);}
if(on&&move==='chidori'&&i>=2&&i<=5){const [hx,hy]=DATA.meta.chidoriHands[i];tile(ctx,'chidori_charge',ef,root-160+(hx-125)*2,14+(hy-106)*2,384,320);}if(on&&move==='slash'&&i>=3&&i<=5)tile(ctx,'sword_arc',Math.min(7,(i-3)*2+ef%2),root-160,14,384,320);
if(document.querySelector('#anchors').checked){ctx.strokeStyle='#fa6d85';ctx.beginPath();ctx.moveTo(root-9,310);ctx.lineTo(root+9,310);ctx.moveTo(root,301);ctx.lineTo(root,319);ctx.stroke();if(move==='throw'&&DATA.meta.handAnchors[i]){const [hx,hy]=DATA.meta.handAnchors[i];ctx.strokeStyle='#88f2dc';ctx.strokeRect(root+(hx-80)*2-4,310+(hy-148)*2-4,8,8);}}
ctx.fillStyle='#d2e5ff';ctx.font='15px system-ui';ctx.fillText(move==='throw'?'人物動作 + 獨立飛行物':'人物動作 + 獨立能量圖層',24,32);document.querySelector('#frame').textContent=String(i+1).padStart(2,'0')+' / 08 · '+stages[i];
sctx.fillStyle='#101a2b';sctx.fillRect(0,0,1536,190);for(let j=0;j<8;j++){tile(sctx,key,j,j*192,25,192,160);sctx.fillStyle=j===i?'#8bdcff':'#8da4c4';sctx.font='12px system-ui';sctx.fillText(String(j+1).padStart(2,'0')+' '+stages[j],j*192+10,18);if(j===i){sctx.strokeStyle='#8bdcff';sctx.strokeRect(j*192+1,1,190,188);}}}
document.querySelectorAll('[data-move]').forEach(b=>b.onclick=()=>{move=b.dataset.move;time=0;document.querySelectorAll('[data-move]').forEach(el=>el.setAttribute('aria-pressed',el===b));render();});document.querySelector('#play').onclick=()=>{playing=!playing;document.querySelector('#play').textContent=playing?'暫停':'播放';};document.querySelector('#step').onclick=()=>{playing=false;document.querySelector('#play').textContent='播放';time=times[(frameAt(time%2.6)+1)%8]+.01;render();};function loop(now){if(last&&playing)time+=Math.min(.05,(now-last)/1000)*Number(document.querySelector('#speed').value);last=now;render();requestAnimationFrame(loop);}requestAnimationFrame(loop);
</script></html>'''
(review / "index.html").write_text(html.replace("__PAYLOAD__",payload))

# A browser-independent animated deliverable, using the same hand/release
# landmarks as the interactive review. Background is opaque for reliable GIFs.
stage_times=[0,.25,.52,.78,.95,1.08,1.3,1.55,1.85]
for name,character in [("naruto-throw",throw),("sasuke-slash",slash),("sasuke-chidori",thrust)]:
    animation=[]
    for tick in range(65):
        t=tick*.04
        idx=next((i for i in range(8) if t<stage_times[i+1]),7)
        ef=int(t*14)%8
        image=Image.new("RGBA",(960,340),"#101a2b")
        d=ImageDraw.Draw(image)
        for x in range(0,960,32):
            d.line((x,0,x,340),fill="#18263c")
        d.rectangle((0,280,960,340),fill="#17283b")
        d.line((0,280,960,280),fill="#48617d")
        root=220 if name=="naruto-throw" else 310+min(1,max(0,(t-.78)/.2))*65
        image.alpha_composite(character[idx].resize((384,320),NEAREST),(round(root-160),-16))
        if name=="naruto-throw":
            hand=hand_anchors[idx]
            if hand and t<.95:
                hx,hy=hand
                ball=sphere(t*2,radius=12).resize((192,192),NEAREST)
                image.alpha_composite(ball,(round(root+(hx-80)*2-96),round(280+(hy-148)*2-96)))
            if .95<=t<1.60:
                progress=(t-.95)/.65
                start=root+(release_hand[0]-80)*2
                x=start+progress*(785-start)
                y=280+(release_hand[1]-148)*2
                image.alpha_composite(effects["chakra_trail"][ef].resize((192,96),NEAREST),(round(x-185),round(y-48)))
                image.alpha_composite(effects["rasengan"][ef].resize((112,112),NEAREST),(round(x-56),round(y-56)))
            if 1.60<=t<2.1:
                k=min(7,int((t-1.60)/.5*8))
                effect=effects["rasengan_impact"][k].resize((224,224),NEAREST)
                image.alpha_composite(effect,(785-112,round(280+(release_hand[1]-148)*2-112)))
        elif name=="sasuke-chidori" and 2<=idx<=6:
            hx,hy=chidori_hands[idx]
            image.alpha_composite(effects["chidori_charge"][ef].resize((384,320),NEAREST),
                                  (round(root-160+(hx-125)*2),round(-16+(hy-106)*2)))
        elif name=="sasuke-slash" and 3<=idx<=5:
            k=min(7,(idx-3)*2+ef%2)
            image.alpha_composite(effects["sword_arc"][k].resize((384,320),NEAREST),(round(root-160),-16))
        d=ImageDraw.Draw(image)
        d.text((24,20),name.upper()+"  /  "+stages[idx],fill="#d1e5ff")
        animation.append(image.convert("RGB"))
    animation[0].save(review/f"{name}.gif",save_all=True,append_images=animation[1:],
                      duration=40,loop=0,optimize=True,disposal=2)
print("Built 3 eight-pose move studies, 80 independent energy/trail/impact cells and offline review.")
