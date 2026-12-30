import { BRANCH_NAMES } from '../characters/branchCombat';
import { CORE_BEASTS } from '../characters/narutoCore';
import { startNormal } from '../characters/normalMoves';
import { trySubstitution } from '../engine/combat';
import { BEAST_STYLE_INFO, getNarutoSkillLabels } from '../characters/narutoSixPaths';
import { getSasukeSkillLabels } from '../characters/sasukeRinnegan';
import { SCROLL_META } from '../characters/scrolls';
import { SUMMON_META } from '../characters/summons';
import { audio } from '../engine/audio';
import { InputManager } from '../engine/input';
import { ActionButton, BattleState, Fighter } from '../engine/types';
import { getAssetUrl } from '../render/assets';

export interface BattleHudCallbacks {
  onTogglePause: () => void;
  onShowMovelist: () => void;
  onResetPositions: () => void;
}

export class BattleHudController {
  private root: HTMLElement;
  private input: InputManager;
  private cb: BattleHudCallbacks;
  private joystickVisible = false;
  private practiceCollapsed = false;

  // Cached DOM refs
  private p1PortraitWrap!: HTMLElement;
  private p1HpFill!: HTMLElement;
  private p1HpDelay!: HTMLElement;
  private p1HpText!: HTMLElement;
  private p1Orbs: HTMLElement[] = [];
  private p1Wins: HTMLElement[] = [];
  private p1Statuses!: HTMLElement;
  private p1Mech!: HTMLElement;

  private p2PortraitWrap!: HTMLElement;
  private p2HpFill!: HTMLElement;
  private p2HpDelay!: HTMLElement;
  private p2HpText!: HTMLElement;
  private p2Orbs: HTMLElement[] = [];
  private p2Wins: HTMLElement[] = [];
  private p2Statuses!: HTMLElement;
  private p2Mech!: HTMLElement;

  private timerEl!: HTMLElement;
  private muteBtn!: HTMLButtonElement;
  private joyZone!: HTMLElement;
  private joyKnob!: HTMLElement;
  private practicePanel: HTMLElement | null = null;

  // Skill buttons
  private btnAttack!: HTMLButtonElement;
  private btnSkill1!: HTMLButtonElement;
  private btnSkill2!: HTMLButtonElement;
  private btnSubskill!: HTMLButtonElement;
  private btnUlt!: HTMLButtonElement;
  private btnSub!: HTMLButtonElement;
  private btnScroll!: HTMLButtonElement;
  private btnSummon!: HTMLButtonElement;

  constructor(container: HTMLElement, state: BattleState, input: InputManager, cb: BattleHudCallbacks) {
    this.root = container;
    this.input = input;
    this.cb = cb;

    this.joystickVisible = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    this.buildDom(state);
    this.bindControls(state);
  }

  private buildDom(state: BattleState) {
    const p1Art = getAssetUrl(state.p1.charId === 'naruto' ? 'naruto_portrait' : 'sasuke_portrait');
    const p2Art = getAssetUrl(state.p2.charId === 'naruto' ? 'naruto_portrait' : 'sasuke_portrait');
    const isPractice = state.config.mode === 'practice';

    this.root.innerHTML = `
      <div class="top-bar">
        <div class="fighter-hud left">
          <div class="hud-portrait-wrap" id="p1-portrait-wrap">
            <img class="hud-portrait pixel-img" src="${p1Art}" alt="${state.p1.name}" />
          </div>
          <div class="hud-bars">
            <div class="hud-name-row">
              <span>${state.p1.name} · ${state.p1.title}</span>
              <div class="win-dots" id="p1-wins">
                <span class="win-dot"></span><span class="win-dot"></span>
              </div>
            </div>
            <div class="hp-track">
              <div class="hp-delay" id="p1-hp-delay" style="width:100%"></div>
              <div class="hp-fill" id="p1-hp-fill" style="width:100%"></div>
              <div class="hp-text" id="p1-hp-text">1000 / 1000</div>
            </div>
            <div class="orbs-row" id="p1-orbs">
              <span class="orb-pip"></span><span class="orb-pip"></span><span class="orb-pip"></span><span class="orb-pip"></span>
              <div class="status-badges" id="p1-statuses"></div>
            </div>
            <div class="mech-row" id="p1-mech"></div>
          </div>
        </div>

        <div class="center-clock">
          <div class="timer-box" id="hud-timer">${isPractice ? '∞' : '60'}</div>
          <div class="hud-tools">
            <button class="tool-mini-btn" id="btn-mute" title="開關音效">${audio.isMuted() ? '🔇' : '🔊'}</button>
            <button class="tool-mini-btn" id="btn-movelist" title="出招表與機制">📖</button>
            <button class="tool-mini-btn" id="btn-joy-toggle" title="顯示/隱藏虛擬搖桿">🕹️</button>
            <button class="tool-mini-btn" id="btn-pause" title="暫停 (P/Esc)">⏸</button>
          </div>
        </div>

        <div class="fighter-hud right">
          <div class="hud-portrait-wrap" id="p2-portrait-wrap">
            <img class="hud-portrait pixel-img" src="${p2Art}" alt="${state.p2.name}" />
          </div>
          <div class="hud-bars">
            <div class="hud-name-row">
              <span>${state.p2.name} · ${state.p2.title}</span>
              <div class="win-dots" id="p2-wins">
                <span class="win-dot"></span><span class="win-dot"></span>
              </div>
            </div>
            <div class="hp-track">
              <div class="hp-delay" id="p2-hp-delay" style="width:100%"></div>
              <div class="hp-fill" id="p2-hp-fill" style="width:100%"></div>
              <div class="hp-text" id="p2-hp-text">1000 / 1000</div>
            </div>
            <div class="orbs-row" id="p2-orbs">
              <span class="orb-pip"></span><span class="orb-pip"></span><span class="orb-pip"></span><span class="orb-pip"></span>
              <div class="status-badges" id="p2-statuses"></div>
            </div>
            <div class="mech-row" id="p2-mech"></div>
          </div>
        </div>
      </div>

      ${
        isPractice
          ? `
        <div class="practice-panel" id="practice-panel">
          <div class="practice-header" id="prac-toggle">
            <span>練習場面板</span>
            <span id="prac-arrow">▾</span>
          </div>
          <div class="practice-body" id="prac-body">
            <div class="practice-row">
              <span>對手</span>
              <select class="practice-select" id="prac-ai-mode">
                <option value="dummy">木樁不動</option>
                <option value="guard">自動格擋</option>
                <option value="fight">實戰 AI</option>
              </select>
            </div>
            <div class="practice-row"><label><input type="checkbox" id="prac-orbs" /> 無限查克拉/能量</label></div>
            <div class="practice-row"><label><input type="checkbox" id="prac-nocd" /> 技能/秘卷無冷卻</label></div>
            <div class="practice-row"><label><input type="checkbox" id="prac-nosub" /> 替身術無冷卻</label></div>
            <div class="practice-row"><span>播放速度</span><select class="practice-select" id="prac-speed"><option value="1">正常 1×</option><option value="0.5">慢放 0.5×</option><option value="0.25">慢放 0.25×</option></select></div>
            <div class="practice-row"><button class="tool-mini-btn" id="prac-inspect-pause">暫停動作</button><button class="tool-mini-btn" id="prac-step">逐格 +1</button></div>
            <div class="practice-row"><label><input type="checkbox" checked id="prac-inputs" /> 顯示輸入及動作</label></div>
            <div class="practice-row"><label><input type="checkbox" id="prac-hitbox" /> 顯示攻擊判定框</label></div>
            <div class="practice-row"><select class="practice-select" id="prac-branch">${(state.p1.core?['短按突進捉取','長按防護','無霸體追擊','尾獸技短按','尾獸技長按']:BRANCH_NAMES[state.p1.charId]).map((name,index)=>`<option value="${index}">${name}</option>`).join('')}</select></div>
            <div class="practice-row"><button class="tool-mini-btn" id="prac-branch-cast">測試分支</button><button class="tool-mini-btn" id="prac-close">近身重置</button><button class="tool-mini-btn" id="prac-foe-sub">對手替身</button></div>
            ${state.p1.core?'<div class="practice-row"><button class="tool-mini-btn" id="prac-foe-punch">對手出拳</button><span>按住K後點此測防反</span></div>':''}
            <output id="prac-inspection" class="practice-inspection"></output>
            <div style="display:flex;gap:4px;margin-top:4px;">
              <button class="tool-mini-btn" id="prac-reset" style="flex:1;">重置站位</button>
              <button class="tool-mini-btn" id="prac-moves" style="flex:1;">出招表</button>
            </div>
          </div>
        </div>
      `
          : ''
      }

      <div class="joystick-zone ${this.joystickVisible ? '' : 'hidden'}" id="joy-zone">
        <div class="joystick-knob" id="joy-knob"></div>
      </div>

      <div class="skill-wheel">
        <button class="skill-btn btn-summon" id="act-summon" data-act="summon">
          <span class="btn-label">蛤蟆吉</span>
          <span class="btn-key">3隻·H</span>
        </button>
        <button class="skill-btn btn-scroll" id="act-scroll" data-act="scroll">
          <span class="btn-label">秘卷</span>
          <span class="btn-key">O</span>
        </button>
        <button class="skill-btn btn-subskill" id="act-subskill" data-act="subskill">
          <div class="hold-ring"></div>
          <span class="btn-label">子技能</span>
          <span class="btn-key">E·長按</span>
        </button>
        <button class="skill-btn btn-sub" id="act-sub" data-act="sub">
          <span class="btn-label">替身</span>
          <span class="btn-key">U</span>
        </button>
        <button class="skill-btn btn-ult" id="act-ult" data-act="ultimate">
          <span class="btn-label">奧義</span>
          <span class="btn-key">4/4·I</span>
        </button>
        <button class="skill-btn btn-skill2" id="act-s2" data-act="skill2">
          <div class="hold-ring"></div>
          <span class="btn-label">二技能</span>
          <span class="btn-key">L·長按</span>
        </button>
        <button class="skill-btn btn-skill1" id="act-s1" data-act="skill1">
          <div class="hold-ring"></div>
          <span class="btn-label">一技能</span>
          <span class="btn-key">K·長按</span>
        </button>
        <button class="skill-btn btn-attack" id="act-atk" data-act="attack">
          <span class="btn-label" style="font-size:15px;">普攻</span>
          <span class="btn-key">J</span>
        </button>
      </div>
    `;

    this.p1PortraitWrap = this.root.querySelector('#p1-portrait-wrap')!;
    this.p1HpFill = this.root.querySelector('#p1-hp-fill')!;
    this.p1HpDelay = this.root.querySelector('#p1-hp-delay')!;
    this.p1HpText = this.root.querySelector('#p1-hp-text')!;
    this.p1Orbs = Array.from(this.root.querySelectorAll('#p1-orbs .orb-pip'));
    this.p1Wins = Array.from(this.root.querySelectorAll('#p1-wins .win-dot'));
    this.p1Statuses = this.root.querySelector('#p1-statuses')!;
    this.p1Mech = this.root.querySelector('#p1-mech')!;

    this.p2PortraitWrap = this.root.querySelector('#p2-portrait-wrap')!;
    this.p2HpFill = this.root.querySelector('#p2-hp-fill')!;
    this.p2HpDelay = this.root.querySelector('#p2-hp-delay')!;
    this.p2HpText = this.root.querySelector('#p2-hp-text')!;
    this.p2Orbs = Array.from(this.root.querySelectorAll('#p2-orbs .orb-pip'));
    this.p2Wins = Array.from(this.root.querySelectorAll('#p2-wins .win-dot'));
    this.p2Statuses = this.root.querySelector('#p2-statuses')!;
    this.p2Mech = this.root.querySelector('#p2-mech')!;

    this.timerEl = this.root.querySelector('#hud-timer')!;
    this.muteBtn = this.root.querySelector('#btn-mute')!;
    this.joyZone = this.root.querySelector('#joy-zone')!;
    this.joyKnob = this.root.querySelector('#joy-knob')!;
    this.practicePanel = this.root.querySelector('#practice-panel');

    this.btnAttack = this.root.querySelector('#act-atk')!;
    this.btnSkill1 = this.root.querySelector('#act-s1')!;
    this.btnSkill2 = this.root.querySelector('#act-s2')!;
    this.btnSubskill = this.root.querySelector('#act-subskill')!;
    this.btnUlt = this.root.querySelector('#act-ult')!;
    this.btnSub = this.root.querySelector('#act-sub')!;
    this.btnScroll = this.root.querySelector('#act-scroll')!;
    this.btnSummon = this.root.querySelector('#act-summon')!;
  }

  private bindControls(state: BattleState) {
    // Support BOTH Tap & Hold on mobile/mouse skill wheel!
    const pointerOwners=new Map<ActionButton,number>();
    this.root.querySelectorAll<HTMLButtonElement>('.skill-btn').forEach((btn) => {
      const action = btn.dataset.act as ActionButton;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if(pointerOwners.has(action))return;
        pointerOwners.set(action,e.pointerId);
        btn.setPointerCapture(e.pointerId);
        this.input.beginPress(action,e.timeStamp/1000);
      });
      btn.addEventListener('pointerup', (e) => {
        if(pointerOwners.get(action)!==e.pointerId)return;
        pointerOwners.delete(action);
        e.preventDefault();
        const target = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLButtonElement>('.skill-btn');
        this.input.finishGesture(action, (target?.dataset.act as ActionButton) ?? null,e.timeStamp/1000);
      });
      const cancelPointer=(e:PointerEvent)=>{if(pointerOwners.get(action)!==e.pointerId)return;pointerOwners.delete(action);this.input.cancelPress(action);};
      btn.addEventListener('pointercancel',cancelPointer);
      btn.addEventListener('lostpointercapture',cancelPointer);
    });

    this.muteBtn.addEventListener('click', () => {
      const m = audio.toggleMute();
      this.muteBtn.textContent = m ? '🔇' : '🔊';
    });

    this.root.querySelector('#btn-movelist')?.addEventListener('click', () => {
      this.cb.onShowMovelist();
    });

    this.root.querySelector('#btn-joy-toggle')?.addEventListener('click', () => {
      this.joystickVisible = !this.joystickVisible;
      this.joyZone.classList.toggle('hidden', !this.joystickVisible);
    });

    this.root.querySelector('#btn-pause')?.addEventListener('click', () => {
      this.cb.onTogglePause();
    });

    // Virtual Joystick
    let dragging = false;
    const updateJoy = (clientX: number, clientY: number) => {
      const rect = this.joyZone.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxR = rect.width * 0.38;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      this.joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.input.setJoystick(dx / maxR, dy / maxR);
    };

    this.joyZone.addEventListener('pointerdown', (e) => {
      dragging = true;
      this.joyZone.setPointerCapture(e.pointerId);
      updateJoy(e.clientX, e.clientY);
    });
    this.joyZone.addEventListener('pointermove', (e) => {
      if (dragging) updateJoy(e.clientX, e.clientY);
    });
    const endJoy = () => {
      dragging = false;
      this.joyKnob.style.transform = 'translate(0px, 0px)';
      this.input.setJoystick(0, 0);
    };
    this.joyZone.addEventListener('pointerup', endJoy);
    this.joyZone.addEventListener('pointercancel', endJoy);

    // Collapsible Practice Panel
    if (state.config.mode === 'practice') {
      const toggle = this.root.querySelector('#prac-toggle');
      const body = this.root.querySelector('#prac-body');
      const arrow = this.root.querySelector('#prac-arrow');
      toggle?.addEventListener('click', () => {
        this.practiceCollapsed = !this.practiceCollapsed;
        body?.classList.toggle('collapsed', this.practiceCollapsed);
        if (arrow) arrow.textContent = this.practiceCollapsed ? '▸' : '▾';
      });

      this.root.querySelector('#prac-branch-cast')?.addEventListener('click',()=>{
        const select=this.root.querySelector<HTMLSelectElement>('#prac-branch');
        const index=Number(select?.value??0);
        if(state.p1.core){
          this.input.triggerAction(index>=3?'skill2':'skill1',index===1||index===4,index===2?'slide':index===1||index===4?'hold':'tap');return;
        }
        const action=index===7?'ultimate':index>=3&&index<6?'skill2':'skill1';
        const variant=index===6?'combo':index%3===1?'hold':index%3===2?'slide':'tap';
        this.input.triggerAction(action,variant==='hold',variant);
      });
      this.root.querySelector('#prac-close')?.addEventListener('click',()=>{
        this.cb.onResetPositions();state.p1.x=440;state.p2.x=530;state.p1.orbs=4;state.p2.orbs=4;
      });
      this.root.querySelector('#prac-foe-sub')?.addEventListener('click',()=>{
        const ok=trySubstitution(state,state.p2);
        const button=this.root.querySelector('#prac-foe-sub');if(button)button.textContent=ok?'已替身':'當前不可替';
      });
      this.root.querySelector('#prac-foe-punch')?.addEventListener('click',()=>{
        const f=state.p2;if(!['idle','move'].includes(f.state))return;
        f.x=state.p1.x+state.p1.facing*100;f.y=state.p1.y;f.facing=state.p1.facing===1?-1:1;
        startNormal(state,f);
      });
      this.root.querySelector('#prac-speed')?.addEventListener('change',(e)=> {state.practice.speed=Number((e.target as HTMLSelectElement).value);});
      this.root.querySelector('#prac-inspect-pause')?.addEventListener('click',(e)=> {
        state.practice.inspectionPaused=!state.practice.inspectionPaused;
        (e.target as HTMLButtonElement).textContent=state.practice.inspectionPaused?'繼續動作':'暫停動作';
      });
      this.root.querySelector('#prac-step')?.addEventListener('click',()=> {
        state.practice.inspectionPaused=true;state.practice.stepFrames++;
        const b=this.root.querySelector('#prac-inspect-pause');if(b)b.textContent='繼續動作';
      });
      this.root.querySelector('#prac-inputs')?.addEventListener('change',(e)=> {state.practice.showInputs=(e.target as HTMLInputElement).checked;});
      const aiSel = this.root.querySelector<HTMLSelectElement>('#prac-ai-mode');
      aiSel?.addEventListener('change', () => {
        state.practice.aiMode = aiSel.value as 'dummy' | 'fight' | 'guard';
      });
      this.root.querySelector<HTMLInputElement>('#prac-orbs')?.addEventListener('change', (e) => {
        state.practice.infiniteOrbs = (e.target as HTMLInputElement).checked;
      });
      this.root.querySelector<HTMLInputElement>('#prac-nocd')?.addEventListener('change', (e) => {
        state.practice.noSkillCd = (e.target as HTMLInputElement).checked;
      });
      this.root.querySelector<HTMLInputElement>('#prac-nosub')?.addEventListener('change', (e) => {
        state.practice.noSubCd = (e.target as HTMLInputElement).checked;
      });
      this.root.querySelector<HTMLInputElement>('#prac-hitbox')?.addEventListener('change', (e) => {
        state.practice.showHitboxes = (e.target as HTMLInputElement).checked;
      });
      this.root.querySelector('#prac-reset')?.addEventListener('click', () => {
        this.cb.onResetPositions();
      });
      this.root.querySelector('#prac-moves')?.addEventListener('click', () => {
        this.cb.onShowMovelist();
      });
    }
  }

  public update(state: BattleState) {
    if(state.config.mode==='practice') {
      const output=this.root.querySelector<HTMLOutputElement>('#prac-inspection');
      if(output){
        output.hidden=!state.practice.showInputs;
        const f=state.p1, held=(['attack','skill1','skill2','sub'] as ActionButton[]).filter(a=>this.input.isActionPressed(a));
        output.textContent=`輸入 ${held.join('+')||'—'}\n動作 ${f.state==='attack'||f.state==='skill1'||f.state==='skill2'||f.state==='ultimate'?f.currentMoveId:f.state} · ${Math.floor(f.stateTimer*60)}f\n連擊 ${f.hitCount} / ${f.comboDamage} 傷害\n離地 ${f.z.toFixed(0)} / 對手 ${state.p2.z.toFixed(0)}\n對手 ${state.p2.state} · 抓取${Math.max(0,state.p2.grabbedUntil-state.timeElapsed).toFixed(2)}s\n冷卻 ${f.skill1Cd.toFixed(1)}/${f.skill2Cd.toFixed(1)} · 奧義${f.orbs}\n上次 ${f.lastComboHits}擊 ${f.lastComboDamage}傷害 ${f.lastComboDuration.toFixed(2)}秒`;
      }
    }
    // Auto-hide practice panel during Cut-in banners so ZERO UI overlaps Cut-in art!
    if (this.practicePanel) {
      this.practicePanel.classList.toggle('cutin-hidden', state.cutin !== null && !state.practice.inspectionPaused);
    }

    this.updateFighterTop(
      state.p1,
      this.p1PortraitWrap,
      this.p1HpFill,
      this.p1HpDelay,
      this.p1HpText,
      this.p1Orbs,
      this.p1Wins,
      state.p1Wins,
      this.p1Statuses,
      this.p1Mech
    );
    this.updateFighterTop(
      state.p2,
      this.p2PortraitWrap,
      this.p2HpFill,
      this.p2HpDelay,
      this.p2HpText,
      this.p2Orbs,
      this.p2Wins,
      state.p2Wins,
      this.p2Statuses,
      this.p2Mech
    );

    if (state.config.mode === 'practice') {
      this.timerEl.textContent = '∞';
    } else {
      this.timerEl.textContent = String(Math.ceil(state.roundTimer)).padStart(2, '0');
    }

    // Update P1 Arc Skill Wheel + Keyboard Press Sync + Hold Charge Rings!
    const p1 = state.p1;
    const labels = p1.core ? {s1Base:'求道玉・捉取',s1Sub:'',s2Base:CORE_BEASTS[p1.core.beast].skill,s2Sub:'',subskill:CORE_BEASTS[p1.core.beast].name+' →',ult:'舊參考奧義'} : p1.charId === 'naruto' ? {s1Base:'分身螺旋丸',s1Sub:'',s2Base:'尾獸查克拉',s2Sub:'',subskill:'組合技',ult:'六道超大玉'} : {s1Base:'劍術千鳥',s1Sub:'',s2Base:'炎遁須佐',s2Sub:'',subskill:'組合技',ult:'因陀羅之矢'};

    this.btnAttack.classList.toggle('pressed', this.input.isActionPressed('attack'));

    this.updateSkillButton(
      this.btnSkill1,
      p1.skill1Phase === 1 ? labels.s1Sub : labels.s1Base,
      'K·按/蓄/滑',
      p1.skill1Phase === 1 ? 0 : p1.skill1Cd,
      p1.skill1Phase === 1,
      false,
      this.input.isActionPressed('skill1'),
      this.input.getHoldProgress('skill1')
    );

    this.updateSkillButton(
      this.btnSkill2,
      p1.skill2Phase === 1 ? labels.s2Sub : labels.s2Base,
      p1.core?'L·短／長按':'L·按/蓄/滑',
      p1.skill2Phase === 1 ? 0 : p1.skill2Cd,
      p1.skill2Phase === 1,
      false,
      this.input.isActionPressed('skill2'),
      this.input.getHoldProgress('skill2')
    );

    this.updateSkillButton(
      this.btnSubskill,
      labels.subskill,
      p1.core?'E·順序切換':'E／K+L',
      p1.core?p1.subskillCd:Math.max(p1.skill1Cd,p1.skill2Cd),
      p1.charId === 'sasuke' && p1.kunaiMarker !== null,
      false,
      this.input.isActionPressed('subskill'),
      this.input.getHoldProgress('subskill')
    );

    const ultReady = p1.orbs >= p1.maxOrbs;
    this.btnUlt.classList.toggle('ready', ultReady);
    this.updateSkillButton(
      this.btnUlt,
      labels.ult,
      `${p1.orbs}/4·I`,
      0,
      false,
      false,
      this.input.isActionPressed('ultimate'),
      0
    );

    const canSub =
      (p1.state === 'hitstun' || p1.state === 'launched' || p1.state === 'knockdown') &&
      p1.subCd <= 0 &&
      p1.subSealTimer <= 0 && p1.orbs>=1 && p1.grabbedUntil<=state.timeElapsed;
    this.btnSub.classList.toggle('urgent', canSub);
    this.updateSkillButton(
      this.btnSub,
      p1.subSealTimer > 0 ? '已封印' : '替身',
      'U',
      p1.subSealTimer > 0 ? p1.subSealTimer : p1.subCd,
      false,
      false,
      this.input.isActionPressed('sub'),
      0
    );

    const scrollMeta = SCROLL_META[p1.scrollId];
    this.updateSkillButton(
      this.btnScroll,
      scrollMeta.shortName,
      'O',
      p1.scrollCd,
      false,
      false,
      this.input.isActionPressed('scroll'),
      0
    );

    const remaining = p1.summons.length - p1.summonIndex;
    const nextSummon = remaining > 0 ? SUMMON_META[p1.summons[p1.summonIndex]] : null;
    this.updateSkillButton(
      this.btnSummon,
      nextSummon ? nextSummon.name.replace('通靈·', '') : '已用盡',
      remaining > 0 ? `${remaining}隻·H` : '0',
      remaining > 0 ? p1.summonCd : 99,
      false,
      remaining === 0,
      this.input.isActionPressed('summon'),
      0
    );
  }

  private updateFighterTop(
    f: Fighter,
    portraitWrap: HTMLElement,
    fill: HTMLElement,
    delay: HTMLElement,
    text: HTMLElement,
    orbs: HTMLElement[],
    wins: HTMLElement[],
    winCount: number,
    statuses: HTMLElement,
    mechEl: HTMLElement
  ) {
    portraitWrap.classList.toggle('hit-shake', f.portraitShakeTimer > 0);
    portraitWrap.classList.toggle('ult-ready', f.orbs >= f.maxOrbs);

    const pct = Math.max(0, (f.hp / f.maxHp) * 100);
    const delayPct = Math.max(pct, (f.displayHp / f.maxHp) * 100);
    fill.style.width = `${pct}%`;
    delay.style.width = `${delayPct}%`;
    const hpText=`${Math.ceil(f.hp)} / ${f.maxHp}`;if(text.textContent!==hpText)text.textContent=hpText;

    orbs.forEach((el, idx) => el.classList.toggle('filled', idx < f.orbs));
    wins.forEach((el, idx) => el.classList.toggle('won', idx < winCount));

    const tags: string[] = [];
    if (f.superArmorTimer > 0) tags.push('霸體');
    if (f.kuramaFormTimer > 0) tags.push('九尾武裝');
    if (f.susanooFormTimer > 0) tags.push('半身須佐');
    if (f.boilBuffTimer > 0) tags.push('怪力無雙');
    if (f.subSealTimer > 0) tags.push('封替身');
    if (f.burnTimer > 0) tags.push('灼燒');
    const statusHtml=tags.map((t) => `<span class="status-badge">${t}</span>`).join('');
    if(statuses.innerHTML!==statusHtml)statuses.innerHTML=statusHtml;

    const mechHtml=`<span class="mech-badge">${f.core?`${CORE_BEASTS[f.core.beast].name} → ${CORE_BEASTS[(f.core.beast+1)%4].name} · 三路普攻`:f.skill1Cd <= 0 && f.skill2Cd <= 0 && f.orbs >= 2 ? '雙技能組合就緒' : '短按／蓄力／滑普攻'}</span>`;
    if(mechEl.innerHTML!==mechHtml)mechEl.innerHTML=mechHtml;
  }

  private updateSkillButton(
    btn: HTMLButtonElement,
    label: string,
    keyText: string,
    cd: number,
    isSubPhase: boolean,
    exhausted: boolean,
    pressed: boolean,
    holdPct: number
  ) {
    btn.classList.toggle('sub-phase', isSubPhase);
    btn.classList.toggle('pressed', pressed);

    const ring = btn.querySelector<HTMLElement>('.hold-ring');
    if (ring) {
      if (holdPct > 0.05) {
        const deg = Math.round(holdPct * 360);
        ring.style.background = `conic-gradient(#fde047 ${deg}deg, transparent ${deg}deg)`;
      } else {
        ring.style.background = 'none';
      }
    }

    const labelEl = btn.querySelector('.btn-label')!;
    const keyEl = btn.querySelector('.btn-key')!;
    if(labelEl.textContent!==label)labelEl.textContent=label;
    if(keyEl.textContent!==keyText)keyEl.textContent=keyText;

    let cdEl = btn.querySelector<HTMLElement>('.cd-overlay');
    if (cd > 0.05 || exhausted) {
      if (!cdEl) {
        cdEl = document.createElement('div');
        cdEl.className = 'cd-overlay';
        btn.appendChild(cdEl);
      }
      const value=exhausted ? '完' : cd >= 1 ? `${Math.ceil(cd)}` : cd.toFixed(1);
      if(cdEl.textContent!==value)cdEl.textContent=value;
    } else if (cdEl) {
      cdEl.remove();
    }
  }
}
