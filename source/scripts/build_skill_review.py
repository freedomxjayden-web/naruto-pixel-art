"""Prepare the agreed imagegen job prompts and honest, local review document.

No API requests, credentials, synthetic replacement artwork or game edits.
"""
from pathlib import Path
import json

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'output/imagegen/skill-review'
PROMPTS = OUT / 'prompts'
for folder in (PROMPTS, OUT / 'images', OUT / 'previews', OUT / 'layers'):
    folder.mkdir(parents=True, exist_ok=True)

BASE = '''Use case: stylized-concept
Asset type: original pixel-art animation production board for a Naruto Shippuden fan fighting game, for art approval, not a screenshot of an existing game.
Style: sophisticated hand-authored pixel art, crisp deliberate pixel clusters, limited coherent palette, hard readable silhouette and cel-like shadow planes. No painterly blur, no smooth gradients on the body. Dynamic anatomy and weight transfer, specific articulated limbs rather than scaling one pose. The energy may use pixel dithering and stepped translucent edges. All character views on a given board share the same body scale and costume.
Backdrop: perfectly flat dark navy #101828, no scenery, no floor texture, ample clean gutters for extracting cells. Distinct isolated energy studies have no characters behind them.
Constraints: redraw the actual anatomy and poses, do not recycle or trace an existing sprite sheet. Hands and feet complete, uncut weapons and effects, no duplicate limbs, no logos, no watermark. Face and eyes stay legible. All full-body action figures face screen-right in side/three-quarter fighting view, planted poses share a visible consistent baseline. Portrait panels may use dramatic perspective. No instructional prose, lettering or decorative borders baked into art; numbered captions will be added locally.
'''
NARUTO = '''Character: adult-height teenage Naruto Uzumaki, Six Paths Sage Mode from late Naruto Shippuden, spiky blond hair, Leaf forehead protector, three whisker markings on each cheek, warm orange/gold irises with cross pupils, no orange pigmentation around the eyes. Golden chakra cloak, black high-collar underlayer, consistent black magatama and circle motifs, coherent black/gold leg and sandal design across every pose. Golden chakra arm is a separate extension, not an extra flesh arm. Avoid mixing Boruto/Baryon designs. Any truth-seeking orbs are a separate isolated accessory group rather than permanently painted on the figure.
'''
SASUKE = '''Character: teenage Sasuke Uchiha, Rinnegan-era late Shippuden, spiky black hair, grey high-collared short-sleeved open-front top, dark arm guards, purple rope belt, dark trousers and shinobi sandals, straight chokuto sword. Anatomical LEFT eye is lavender six-tomoe Rinnegan; anatomical RIGHT is red Sharingan. Front-facing portrait therefore shows red on viewer-left and lavender on viewer-right. Both arms present, no Boruto cloak, no modern outfit. Violet Susanoo and black Amaterasu flames with restrained violet edges are separate effects, never ordinary orange fire.
'''

JOBS = [
 ('01-naruto-model', '鳴人造型基準', NARUTO, '''Layout: a 2x2 model board. Top-left front three-quarter full-body guard, top-right right-facing full-body guard, bottom-left forward ninja-run key pose, bottom-right large determined face close-up. Mature athletic teenage proportions, clear head/hair/hand construction, controlled golden silhouette. No ball, attack effects or giant avatar in these panels.'''),
 ('02-sasuke-model', '佐助造型基準', SASUKE, '''Layout: a 2x2 model board. Top-left front three-quarter full-body sword guard, top-right right-facing full-body guard, bottom-left low forward ninja-run key pose holding the sword safely back, bottom-right large intense face close-up showing correct asymmetric eyes. Cool composed posture, clear sword grip and purple rope belt. No giant avatar or attack effects.'''),
 ('03-naruto-s1', '鳴人技能一：影分身與螺旋丸', NARUTO, '''Layout: exact 4-column by 4-row board with equal cells and generous gutters. Top two rows are EIGHT ordered full-body character-only keyframes, read left to right: guard; low load; clone summoning hand sign; forward weight transfer; open driving palm at chest height CONTACT; follow-through shoulder and hips; arm retract; guard. The real body must PUSH the Rasengan into an opponent, never throw it. Do not bake balls into the character-only cells. Third row is FOUR branch key poses: two for a clone-assisted Giant Rasengan (form, downward push); two for a separate golden chakra-arm reach and physical follow-up. Bottom row is FOUR isolated layer studies: blue-white Rasengan with visible spiral core; supporting clone attack pose; golden chakra hand/forearm; expanding contact impact. Side-by-side comparisons must show the pushing palm and exact sphere contact point without hiding the face.'''),
 ('04-naruto-s2', '鳴人技能二：尾獸查克拉', NARUTO, '''Layout: exact 4 columns by 4 rows. First eight cells are ordered full-body CHARACTER-ONLY throwing keyframes: ready; lower hips; draw throwing arm back; coil waist with raised rear hand; fully extend open palm RELEASE; arm sweeps through; recover; guard. Empty hands after RELEASE. Do not bake a projectile into those eight character cells. Third row: TWO key poses for short-range Magnet Release Rasengan (cursed-seal sand-like sphere, palm thrust), TWO key poses for Boil Release enhanced taijutsu (steam build and explosive drive). Bottom row: isolated lava Rasenshuriken (red-orange molten nucleus inside four pale wind blades, steam), four-phase rotational study, detached tapered trail, radial molten/wind impact. The Rasenshuriken is throwable; the Magnet Rasengan stays hand-driven. Strong clean throwing silhouette, pitched pelvis and trailing cloak.'''),
 ('05-sasuke-s1', '佐助技能一：劍術與千鳥', SASUKE, '''Layout: exact 4 columns by 4 rows. First eight cells are ordered full-body character-only poses: sword guard; rear shoulder load; rotate hips; diagonal sword cut; low Chidori palm thrust CONTACT; extended follow-through; retract; sword guard. Keep sword blade and grip physically connected. Do not paint lightning over the character-only cells. Third row: TWO Chidori Sharp Spear poses (hand preparation, forward extended hand), TWO Chidori Current poses (compress stance, all-around discharge stance). Bottom row isolated effects: curved silver slash aligned to sword trajectory, branching blue-white palm lightning, long narrow Chidori spear, ground-hugging circular electrical discharge. Telegraph each attack through anatomy; avoid random lightning hiding the eyes.'''),
 ('06-sasuke-s2', '佐助技能二：炎遁與須佐', SASUKE, '''Layout: exact 4 columns by 4 rows. First eight cells show full-body Sasuke on a constant baseline plus an independent translucent violet Susanoo bow arm when appropriate: guard; left-eye focus; summon skeletal forearm; form curved bow; pull bowstring; RELEASE open fingers; recoil; guard. Characters remain visible in front of the larger spectral arm. Third row: TWO Blaze Release Kagutsuchi poses (eye focus, black-flame shape control), TWO kunai/Amenotejikara poses (throw kunai, reappear facing slash). Bottom row isolated layers: black flame with violet edge, Susanoo bow+taut string+separate arrowhead, detached black-flame arrow with directional trail, clean violet swapping distortion and kunai pair. Bow must actually be drawn before release, never a human firing a floating arrow with no bow.'''),
 ('07-naruto-combo', '鳴人組合技：影分身・尾獸螺旋連擊', NARUTO, '''Layout: four equal-height rows. Top two rows each have FOUR equal panels: eight action storyboard keyframes, all readable left-to-right: hand sign; two shadow clones flank a neutral grey faceless training silhouette; golden chakra hand catches its escape path; main Naruto drives palm-held Rasengan into torso; bodily contact CONFIRMED; clone lifts a tail-beast infused Rasenshuriken; Naruto RELEASES the detached projectile at the recovering silhouette; directional spiral impact. Neutral silhouette is only for contact staging, not a new playable character. Row three is ONE WIDE dedicated cinematic cut-in, determined Naruto eyes with a clone silhouette behind, strong gold/blue contrast, no giant Kurama. Bottom row FOUR isolated layers: clone smoke, chakra catch arm, tail-beast wind projectile, directional impact. Distinguish this short combo cinematic from the giant-avatar ultimate. Pose rhythm: load, contact, controlled follow-through, no permanent full-screen glow.'''),
 ('08-sasuke-combo', '佐助組合技：天手力・炎遁千鳥', SASUKE, '''Layout: four equal-height rows. First two rows each FOUR storyboard panels: cast kunai; focused left Rinnegan; kunai and Sasuke exchange positions with restrained spatial streaks; land behind a neutral grey faceless training silhouette; shaped black flames close one retreat lane; compress hips and load Chidori palm; CHIDORI CONTACT to training silhouette torso with controlled black flame accent; clean finish and recovery. Third row ONE WIDE original cinematic cut-in: extreme close-up of LEFT lavender six-tomoe Rinnegan, lightning reflection and black-flame fringe, no giant Susanoo. Bottom row FOUR isolated layers: kunai swap distortion, black flame strip, black-flame/blue-lightning Chidori palm effect, directional puncture impact. Avoid portraying an untelegraphed teleport behind the target as an unavoidable guaranteed hit.'''),
 ('09-naruto-ultimate', '鳴人奧義：三頭六臂九喇嘛', NARUTO, '''Layout: THREE equal landscape panels stacked vertically, cinematic storyboard with coherent side of attack. Panel 1 GATHER: Naruto inside a colossal luminous golden three-headed SIX-ARMED Kurama avatar combining shadow-clone avatars, vast natural energy streams; fox identity legible, not a humanoid six-armed statue. Panel 2 RELEASE: the avatar launches TWO DISTINCT giant attacks, one Tailed Beast Ball Rasenshuriken with dark core and one Six Paths Ultra-Big Ball Rasenshuriken with luminous wind core, clear four-blade silhouettes, trailing arms and enormous weight transfer. Panel 3 COLLISION: the two attacks converge toward a distant violet arrow front, high contrast contact centre with stepped pixel shock rings; preserve both attack directions. Epic scale, broad negative space and readable silhouette. No ordinary human merely holding two colored marbles; do not paint a full-size human bigger than Kurama. Original pixel art composition, not tracing an anime still.'''),
 ('10-sasuke-ultimate', '佐助奧義：因陀羅之矢', SASUKE, '''Layout: THREE equal landscape panels stacked vertically with consistent attack direction. Panel 1 GATHER: Sasuke visible small inside the head of a colossal violet Complete Body Susanoo enhanced by absorbed tailed-beast chakra, luminous lightning channels and winged armored silhouette. Panel 2 DRAW AND RELEASE: Susanoo grips a huge bow with one hand, other hand fully draws string to release a GIANT LIGHTNING ARROW; show loaded shoulders, actual bow curvature and string geometry, energy arrow detached at release. Panel 3 COLLISION: massive violet/blue-white arrow hits opposing golden/dark-core dual Rasenshuriken fronts, radial pixel shockwave without obscuring arrow trajectory. Distinct helmeted Susanoo silhouette, immense scale, strong diagonal tension. No human-sized archer masquerading as complete Susanoo, no Naruto in this board except distant attacks. Original composition, no tracing anime screenshots.'''),
]

manifest = {'schema_version':1, 'model':'gpt-image-2.6', 'provider':'moflux',
 'base_url':'https://mofluxapi.com/v1', 'maximum_attempts':12, 'maximum_cost_quoted_dollars':1.20,
 'currency_verified':False, 'account_price_verified':False, 'charged_requests_sent':0,
 'status':'blocked_network_and_dependency', 'assets':[]}
lines=[]
for asset_id,title,character,brief in JOBS:
    prompt=BASE+character+brief+'\n'
    (PROMPTS/f'{asset_id}.txt').write_text(prompt,encoding='utf-8')
    lines.append(json.dumps({'prompt':prompt,'model':'gpt-image-2.6','size':'1536x1024',
      'quality':'high','n':1,'out':f'images/{asset_id}.png'},ensure_ascii=False))
    manifest['assets'].append({'id':asset_id,'title':title,'status':'not_generated',
      'prompt':f'prompts/{asset_id}.txt','image':None,'preview':None,'layers':[],
      'facing':'right','frame_count':8 if 3<=len(manifest['assets'])+1<=8 else None,
      'anchor_policy':'body scale and planted foot position constant; annotate actual pixel landmarks after generation',
      'contact_frame':5 if asset_id in ('03-naruto-s1','05-sasuke-s1') else None,
      'release_frame':5 if asset_id=='04-naruto-s2' else 6 if asset_id=='06-sasuke-s2' else None,
      'cutin_trigger':'confirmed_contact' if 'combo' in asset_id else 'ultimate_start' if 'ultimate' in asset_id else None})
(OUT/'素材索引.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
(PROMPTS/'jobs.jsonl').write_text('\n'.join(lines)+'\n',encoding='utf-8')

cards=[
('03-naruto-s1','鳴人技能一：影分身與螺旋丸',
 '短按：分身切入＋本體近身推丸；長按：分身協力大玉螺旋丸；滑普攻：查克拉手臂追擊。',
 '待機 → 壓低重心 → 分身結印 → 踏步送肩 → 掌心接觸 → 扭腰推入 → 撤臂 → 戒備。',
 '本體、兩個分身、煙霧、掌中藍白螺旋丸、金色查克拉手臂、接觸旋渦分層。',
 '影分身與螺旋丸屬原作能力；本連段及查克拉手臂接法為遊戲化編排。精確章節尚待核實。',
 '第5幀接觸。螺旋丸貼掌推入，唔變成普通遠程飛行球；分身有不同出現時差、腳底位置與受力姿勢。'),
('04-naruto-s2','鳴人技能二：尾獸查克拉',
 '短按：熔遁螺旋手裏劍投擲；長按：磁遁螺旋丸近身突進；滑普攻：沸遁怪力突進拳。',
 '戒備 → 沉腰 → 後拉手臂 → 扭腰蓄勢 → 張掌放手 → 手臂順勢揮過 → 回收重心 → 戒備。',
 '角色空手動作、持球定位層、熔岩核心、四向風刃、蒸氣尾跡、飛行旋轉、撞擊環；磁遁咒印及沸遁蒸氣另存。',
 '熔遁：漫畫673／疾風傳424；磁遁：漫畫674／疾風傳424，已從Narutopedia二手資料核對。沸遁具體章節待核。',
 '第5幀放手；之後球體只在獨立飛行圖層。熔遁核心偏熔岩，風刃仍清楚；磁遁為近身附咒印，封替身1秒是平衡改編。'),
('05-sasuke-s1','佐助技能一：劍術與千鳥',
 '短按：草薙劍斬擊銜接千鳥；長按：千鳥銳槍；滑普攻：千鳥流近身放電。',
 '持劍戒備 → 後肩蓄力 → 轉髖 → 斜斬 → 壓身千鳥接觸 → 貫穿順勢 → 撤手 → 收劍戒備。',
 '角色、實體劍、沿劍路刀光、掌中雷光、直線千鳥銳槍、環身千鳥流、接觸閃光。',
 '草薙劍、千鳥、千鳥銳槍、千鳥流屬原作能力；串連及反制判定為遊戲化設計。精確章節尚待核實。',
 '第5幀接觸；握劍手唔穿模，雷光由手掌分叉，面部唔被雷電完全遮住；千鳥流唔畫成遠程光球。'),
('06-sasuke-s2','佐助技能二：炎遁與須佐',
 '短按：加具土命控制黑炎；長按：須佐手臂拉弓釋放炎遁之箭；滑普攻：苦無＋天手力換位追斬。',
 '戒備 → 左眼聚焦 → 須佐骨骼手臂形成 → 成弓 → 拉滿弓弦 → 放箭 → 回彈 → 戒備。',
 '佐助本體、須佐手臂、弓、弦、箭、黑炎、箭尾、苦無、換位空間線、落點陰影。',
 '加具土命、須佐弓箭、天手力交換位置為原作能力。具體分支排列及苦無換位後追斬為本作編排；章節待核實。',
 '第6幀放箭；射出前要實際拉弦，須佐不可只係背後一團紫色光。佐助解剖左眼輪迴眼、右眼寫輪眼。'),
('07-naruto-combo','鳴人組合技：影分身・尾獸螺旋連擊',
 '雙技能同按，或技能互滑；分身包夾 → 查克拉手臂限制退路 → 本體螺旋丸接觸 → 尾獸螺旋手裏劍收尾。',
 '結印 → 分身分兩側切入 → 查克拉手臂伸展 → 本體進身 → 接觸確認／特寫 → 分身托球 → 本體投擲 → 方向性爆開。',
 '三個人物層、分身煙、手臂、持球、投擲物、命中、獨立眼神／分身特寫。',
 '組合名稱、連接次序及命中確認特寫均為本作遊戲化編排；不是原作已命名招式。',
 '命中確認後0.22秒專屬特寫；約1.2秒完整演出、3–5擊。開招與落空唔出命中特寫；唔可沿用巨型九喇嘛奧義圖。'),
('08-sasuke-combo','佐助組合技：天手力・炎遁千鳥',
 '雙技能同按，或技能互滑；投苦無 → 換位 → 黑炎限制退路 → 千鳥貫穿。',
 '投出苦無 → 左眼聚焦 → 交換位置 → 落地壓低重心 → 黑炎成形 → 千鳥後蓄 → 接觸確認／特寫 → 穩定收勢。',
 '本體、苦無原位及交換位、空間線、黑炎、千鳥雷光、貫穿閃光、輪迴眼橫向特寫。',
 '能力來自原作；組合名稱、串連及限制退路的場地效果為本作編排，不宣稱為官方手遊既有技能。',
 '命中後0.22秒特寫；換位有先兆同落點，保留替身反制。與因陀羅之矢用不同特寫及尺度。'),
('09-naruto-ultimate','鳴人奧義：三頭六臂九喇嘛',
 '4點奧義；三頭六臂九喇嘛聚集自然能量，釋放兩種不同核心嘅巨型螺旋手裏劍。',
 '聚能關鍵構圖 → 三頭六臂形態蓄勢 → 雙攻擊釋放 → 遠端碰撞關鍵構圖。首輪3張構圖，不冒充完整動畫。',
 '鳴人本體、三頭六臂九喇嘛、自然能量流、深色尾獸玉核心手裏劍、明亮風遁核心手裏劍、尾跡、撞擊；奧義特寫。',
 '依據終結之谷最終決戰。精確招式中日文名稱及章節需再次核對；首輪不標為已核查。',
 '形態係多頭多臂狐形查克拉體，唔畫成人形六臂雕像。兩枚攻擊核心要不同，人物比例不能大過九喇嘛。'),
('10-sasuke-ultimate','佐助奧義：因陀羅之矢',
 '4點奧義；吸收尾獸查克拉後嘅須佐拉滿巨弓，釋放巨大雷遁箭矢。',
 '吸收／聚能構圖 → 巨弓拉滿 → 放箭關鍵構圖 → 遠端碰撞。首輪3張構圖，不冒充完整動畫。',
 '小比例佐助、強化須佐、弓、弦、巨大雷箭、尾獸查克拉流、箭尾、碰撞；獨立奧義特寫。',
 '依據終結之谷最終決戰。強化形態命名及精確章節待核實。',
 '須佐有清楚頭盔、翼與鎧甲輪廓；真實握弓與拉弦幾何；唔用人形小弓箭取代巨大須佐。'),
]

md='''# 角色技能圖片驗收

> **目前交付：設計規格及產圖工作檔。新圖片尚未生成，未達圖片驗收條件。**
> 付費生圖請求：0；已知生圖費用：0。未更改遊戲戰鬥程式。舊圖未當作新圖放入本驗收包。

## 製作狀態與阻礙

- 指定途徑：Moflux／`gpt-image-2.6`；不自行換模型。
- 本工作階段未提供內置 `image_gen` 工具。
- Python、curl、Node.js均遇到中轉站DNS失敗；主站、備用站及PyPI均不可解析，未偵測到代理設定。
- 已自行建立專用虛擬環境並安裝 `openai`、`pillow`，套件下載因PyPI DNS失敗而未完成；離線快取亦無openai套件。
- 網頁生圖需登入，且使用者已指出該途徑不可用，不再以網頁替代指定CLI。
- 生圖圖片、動態GIF、逐幀清稿及實際錨點，必須等真正產圖後完成，不能以提示詞或程式示意代替。

## 已確認技能總表

|角色／技能|短按|長按|滑向普攻|
|---|---|---|---|
|鳴人技能一|分身螺旋丸|分身協力大玉螺旋丸|查克拉手臂追擊|
|鳴人技能二|熔遁螺旋手裏劍|磁遁螺旋丸|沸遁怪力突進拳|
|佐助技能一|劍術銜接千鳥|千鳥銳槍|千鳥流|
|佐助技能二|加具土命黑炎|須佐炎遁之箭|苦無／天手力換位追斬|

普攻、2主技能、奧義、替身、秘卷、通靈採手遊式操作思路。無額外尾獸切換／換位按鈕。秘卷、通靈本輪不重畫。

### 原作與美術準則

六道鳴人與輪迴眼佐助為基準；可使用整部《疾風傳》兩人曾用過嘅能力。漫畫設定優先，動畫只補動作演出；官方手遊參考互動與回饋，不照搬其圖片。

角色新圖要以明確肢體姿勢製造張力：沉腰、轉髖、肩臂送出、重心回收。避免全身拉長壓扁。兩人頭身比、服裝、眼睛及像素密度一致；普通招式唔以巨大光效遮住動作。

## 輸入規格與代價（設計值，未實裝／未平衡測試）

|操作|規則|
|---|---|
|短按|放手時未達300ms，且未成立派生或組合技，派發短按分支|
|長按|300ms顯示蓄力完成，放手才施放；蓄力期間可受擊打斷|
|滑普攻|技能按下後滑至普攻，放手直接出派生；不額外出原技能／普通攻擊|
|滑出取消|放手時在所有有效區外、pointercancel、失焦或受擊，取消待發指令|
|雙按組合|兩技能按下相差≤120ms，成立後鎖定單一組合指令，待任一手指首次放開提交；清除另一技能待發指令|
|互滑組合|由任一技能按鈕滑至另一技能，放手提交，與雙按等價|
|優先序|已成立組合技＞滑普攻＞長按＞短按；一個手勢最多一招|
|鍵盤|K／L主技能，J普攻；K+L按下間隔≤120ms形成組合，按住技能再按J形成滑普攻等價派生|
|非法組合|資源／冷卻不符則提示失敗，不悄悄改成普通技能；不扣資源|

兩鍵均已放開而未形成組合、但按下間隔仍可能落入120ms時，短按提交最多等到首鍵按下後120ms，避免先發短按再誤發組合。蓄力完成唔自動施放，係與舊版實作嘅重要差異。

|項目|初始代價|
|---|---|
|技能一所有分支|共享10秒冷卻|
|技能二所有分支|共享12秒冷卻|
|磁遁長按|另扣1奧義點；命中封替身初定1秒，屬平衡改編|
|組合技|兩技能就緒＋2奧義點；開招提交後扣點，兩技進18秒冷卻，失手／被打斷不退回|
|組合演出|命中確認才顯示約0.22秒特寫；總演出約1.2秒、3–5擊，保留替身反制|
|奧義|4奧義點；與組合技分開，使用獨立巨型形態及特寫|

## 造型基準卡

|基準|要求|產圖狀態|
|---|---|---|
|鳴人|六道仙人眼、金色查克拉外衣、黑色勾玉／圓形紋樣；唔混入重粒子模式|未生成；[提示詞](prompts/01-naruto-model.txt)|
|佐助|灰色高領上衣、紫繩腰帶、草薙劍；解剖左眼輪迴眼／右眼寫輪眼，正面觀眾左側為紅眼|未生成；[提示詞](prompts/02-sasuke-model.txt)|

## 逐招驗收卡
'''
for asset_id,title,branches,story,layers,evidence,checks in cards:
    md+=f'''\n### {title}

**狀態：未生成圖片；未驗收。** [產圖提示詞](prompts/{asset_id}.txt)

- **分支／觸發**：{branches}
- **動作分鏡**：{story}
- **分層資產**：{layers}
- **原作依據**：{evidence}
- **重點驗收**：{checks}

|驗收內容|目前狀態|
|---|---|
|新繪關鍵構圖及逐幀PNG|待真正產圖|
|GIF動態預覽|待逐幀清稿後製作|
|獨立透明特效圖|待生成、拆層及去底檢查|
|像素錨點與播放時間|待按實際圖片量測；不填虛構數值|
|使用者接受／修改意見|待圖片完成後驗收|
'''

md+='''
## 來源與核實狀態

- [手遊官方決鬥場入門介紹](https://hyrz.qq.com/a20201110xinshou/info.html?aid=13180463)：已讀；支持替身消耗1奧義點、技能命中獲點及4點奧義等共通思路。2020年文章，不代表所有當前忍者版本。
- [熔遁螺旋手裏劍](https://naruto.fandom.com/wiki/Sage_Art:_Lava_Release_Rasenshuriken)：已讀二手百科；列漫畫673、疾風傳424及熔岩核心／風刃蒸氣描述。
- [磁遁螺旋丸](https://naruto.fandom.com/wiki/Sage_Art:_Magnet_Release_Rasengan)：已讀二手百科；列漫畫674、疾風傳424，近身推入、咒印擴散及固身。漫畫彩色版偏砂球、動畫偏查克拉球。
- [Moflux模型價目](https://mofluxapi.com/pricing)：此前列表顯示gpt-image-2.6，但帳戶適用價、幣別及此模型尺寸能力仍待核實。
- 其餘招式精確章節及奧義正式名稱未完成逐項查核，不能標記成已還原原作。

## 產圖預算、交付檢查

模型固定gpt-image-2.6；10次首輪＋最多2次修訂，所有收費嘗試合計≤12次且不得超過已批准$1.20。報價幣別及帳戶組別未核實前不送付費請求。SDK自動重試必須停用，避免一個指令造成多次嘗試。一次一張，前兩張先檢查造型；不盲目全批生成。

本包共有10份文字提示詞與一份`jobs.jsonl`。JSONL只係工作清單，不係一鍵自動批准12次生圖。`素材索引.json`保留實際生成狀態，尚未生成嘅圖片路徑為null，沒有假圖片連結。

完成圖片後逐項檢查：

- [ ] 兩張造型一致，眼睛、肢體、服裝及武器正確。
- [ ] 四張主技能圖表各有八幀代表路線、兩條分支關鍵姿勢及獨立特效。
- [ ] 兩組組合技有自己嘅動作、特效及橫向特寫。
- [ ] 兩個奧義各有三張關鍵構圖，清楚區分巨大形態及攻擊方向。
- [ ] 所有透明層邊緣無色邊，人物尺度、腳底及手掌錨點逐幀量測。
- [ ] 投擲放手後人物無黐住球體；近身螺旋丸不誤變遠程。
- [ ] PNG、GIF能實際開啟，MD圖片連結及素材索引有效。
- [ ] 輸入邊界：299／300ms、119／120／121ms、互滑、滑出取消、資源不足及冷卻不足。
- [ ] 通過嘅圖片才嵌入本檔，不用舊預覽或程式圖冒充新產圖。
'''
(OUT/'角色技能圖片驗收.md').write_text(md,encoding='utf-8')
print(f'Wrote {OUT}/角色技能圖片驗收.md')
print('10 prompts, 10-job manifest, 8 skill cards; generated image count: 0.')

