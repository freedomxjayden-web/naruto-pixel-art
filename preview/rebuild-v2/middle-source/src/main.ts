import './styles.css';
import { SCROLL_META } from './characters/scrolls';
import { audio } from './engine/audio';
import { BattleSimulation, createBattleState, getWinnerLabel } from './engine/gameLoop';
import { InputManager } from './engine/input';
import {
  AiDifficulty,
  ARENA_WIDTH,
  BattleState,
  CharacterId,
  GameMode,
  MatchConfig,
  ScrollId,
  VIEW_HEIGHT,
  VIEW_WIDTH,
} from './engine/types';
import { getAssetUrl, preloadAllAssets } from './render/assets';
import {
  renderFighter,
  renderKunaiMarker,
  renderMeditationClone,
  renderSubLog,
} from './render/pixelArt';
import { preloadAllSpriteSheets } from './render/spriteSheet';
import { preloadMoveArt } from './render/moveArt';
import { preloadCoreArt } from './render/coreSprites';
import { preloadCoreEffects } from './render/coreEffects';
import { renderStage } from './render/stage';
import { renderParticlesAndOverlay, renderProjectile } from './render/vfx';
import { BattleHudController } from './ui/battleHud';

const SCROLL_LIST: ScrollId[] = ['bati', 'qixuan', 'san', 'leidian'];
const MIDDLE_STUDY=location.pathname.includes('/middle-lab/');
const PALM_STUDY=location.pathname.includes('/core-motion/');
const CORE_PREVIEW=MIDDLE_STUDY||PALM_STUDY||location.pathname.includes('/core-lab/')||new URLSearchParams(location.search).get('core')==='1';
const DIFFICULTY_LIST: { id: AiDifficulty; label: string }[] = [
  { id: 'genin', label: '下忍' },
  { id: 'chunin', label: '中忍' },
  { id: 'anbu', label: '暗部' },
  { id: 'kage', label: '影級' },
];

class NarutoPixelGameApp {
  private appRoot: HTMLElement;
  private canvas!: HTMLCanvasElement;
  private ctx!: CanvasRenderingContext2D;
  private uiLayer!: HTMLElement;
  private modalLayer!: HTMLElement;

  private input = new InputManager();
  private sim = new BattleSimulation();
  private battleState: BattleState | null = null;
  private hud: BattleHudController | null = null;

  private selectedChar: CharacterId = 'naruto';
  private selectedScroll: ScrollId = 'bati';
  private selectedDifficulty: AiDifficulty = 'chunin';

  private rafId = 0;
  private lastTime = 0;
  private modalShownForMatchOver = false;

  constructor(root: HTMLElement) {
    this.appRoot = root;
    this.input.onPauseToggle = () => this.togglePause();
    this.input.onAnyInput = () => audio.unlock();
  }

  public async boot() {
    this.appRoot.innerHTML = `
      <div class="game-shell">
        <div class="stage-frame" id="stage-frame">
          <canvas id="game-canvas" width="${VIEW_WIDTH}" height="${VIEW_HEIGHT}"></canvas>
          <div id="ui-layer"></div>
          <div id="modal-layer"></div>
        </div>
      </div>
    `;

    this.canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
    this.ctx = this.canvas.getContext('2d')!;
    this.ctx.imageSmoothingEnabled = false;
    this.uiLayer = document.getElementById('ui-layer')!;
    this.modalLayer = document.getElementById('modal-layer')!;

    await Promise.all([preloadAllAssets(), preloadAllSpriteSheets(), preloadMoveArt(),CORE_PREVIEW?Promise.all([preloadCoreArt(),preloadCoreEffects()]):Promise.resolve()]);
    this.renderMainMenu();
  }

  private renderMainMenu() {
    this.stopLoop();
    this.battleState = null;
    this.hud = null;
    this.modalLayer.innerHTML = '';
    audio.stopBgm();

    const bgUrl = getAssetUrl('title_bg');
    const narutoPortrait = getAssetUrl('naruto_portrait');
    const sasukePortrait = getAssetUrl('sasuke_portrait');
    const currentScroll = SCROLL_META[this.selectedScroll];

    this.uiLayer.innerHTML = `
      <div class="screen-overlay" style="background-image: url('${bgUrl}')">
        <div class="screen-backdrop"></div>

        <div class="title-header">
          <div class="title-badge">${MIDDLE_STUDY?'鳴人中路普攻 · 30 張動作驗收':PALM_STUDY?'螺旋丸動作時序測試 · 美術仍待重畫':CORE_PREVIEW?'核心 V5 · 投擲銜接／黑棒修復／人物層次':'V2.2 動作與技能測試 · 完整演出製作中'}</div>
          ${CORE_PREVIEW?`<nav class="review-nav"><a href="../${MIDDLE_STUDY?'middle-review':PALM_STUDY?'motion-review':'core-review'}.html">本版驗收說明</a><a href="../core-lab/?v=5.1">V5對照版</a><a href="../../../">原有首頁</a></nav>`:location.pathname.includes('/lab/') ? '<nav class="review-nav"><a href="../?v=2.2">重製進度／美術驗收</a><a href="../../../">原有版本</a></nav>':''}
          <h1 class="game-title">火影像素格鬥 · 終結之谷・疾風傳對戰</h1>
          <p class="game-subtitle">${MIDDLE_STUDY?'拳 → 肘 → 踢 → 突進螺旋丸 · 先驗收此段，其他招式未全面重製':PALM_STUDY?'先試鳴人中路第四擊 · 今次只修動作時序，人物過渡畫仍欠缺':CORE_PREVIEW?'新繪像素動作已接入 · 組合技與全屏演出尚未重製':'新繪基本動作逐組接入；技能及全屏演出仍包含參考素材'}</p>
        </div>

        <div>
          <div class="select-grid">
            <div class="char-card ${this.selectedChar === 'naruto' ? 'selected-naruto' : ''}" id="pick-naruto">
              <img class="char-avatar pixel-img" src="${narutoPortrait}" alt="六道鳴人" />
              <div class="char-info">
                <h3>漩渦鳴人 <span class="char-tag tag-gold">六道仙人模式</span></h3>
                <p class="char-kit">
                  ${CORE_PREVIEW?'<b>J：</b>上／中／下三路普攻<br/><b>K：</b>突進捉取／按住防護，J派生<br/><b>L：</b>尾獸技長短按 · <b>E：</b>切換尾獸':'<b>K：</b>影分身螺旋丸／大玉丸／查克拉手臂<br/><b>L：</b>熔遁投擲／磁遁近身封印／沸遁怪力<br/><b>K+L：</b>分身尾獸連擊 · <b>I：</b>六道超大玉手裏劍'}
                </p>
              </div>
            </div>

            <div class="char-card ${this.selectedChar === 'sasuke' ? 'selected-sasuke' : ''}" id="pick-sasuke">
              <img class="char-avatar pixel-img" src="${sasukePortrait}" alt="輪迴眼佐助" />
              <div class="char-info">
                <h3>宇智波佐助 <span class="char-tag tag-violet">輪迴眼</span></h3>
                <p class="char-kit">
                  <b>K：</b>草薙劍千鳥／千鳥銳槍／千鳥流<br/>
                  <b>L：</b>加具土命／須佐炎遁箭／天手力追斬<br/>
                  <b>K+L：</b>炎遁千鳥連擊 · <b>I：</b>因陀羅之矢
                </p>
              </div>
            </div>
          </div>

          <div class="config-row">
            <div class="config-box">
              <div class="config-label">
                <span>選擇秘卷（O鍵釋放）</span>
                <span style="color:#fde047;">通靈默認：蛤蟆吉 → 猿魔 → 熊貓</span>
              </div>
              <div class="pill-group" id="scroll-pills">
                ${SCROLL_LIST.map(
                  (id) =>
                    `<button class="pill-btn ${this.selectedScroll === id ? 'active' : ''}" data-scroll="${id}">${SCROLL_META[id].shortName}</button>`
                ).join('')}
              </div>
              <div class="scroll-desc" id="scroll-desc">${currentScroll.name}：${currentScroll.desc}</div>
            </div>

            <div class="config-box">
              <div class="config-label"><span>人機決鬥場 AI 難度</span></div>
              <div class="pill-group" id="diff-pills">
                ${DIFFICULTY_LIST.map(
                  (d) =>
                    `<button class="pill-btn ${this.selectedDifficulty === d.id ? 'active' : ''}" data-diff="${d.id}">${d.label}</button>`
                ).join('')}
              </div>
              <div class="scroll-desc">三局兩勝制 · 60秒倒數 · 殘血奧義慢動作斬殺</div>
            </div>
          </div>

          <div class="cta-bar">
            <div class="controls-hint">
              ${CORE_PREVIEW?'鍵盤：WASD走位 · ↑／↓＋J選路 · K捉取／防反 · L尾獸技 · E切換 · U替身 · 組合演出未接入':'鍵盤：WASD走位 · J普攻 · K/L短按、長按、滑J · K+L組合 · I奧義 · U替身 · O秘卷 · H通靈'}
            </div>
            <div class="mode-buttons">
              <button class="btn-secondary" id="start-practice">練習場</button>
              <button class="btn-primary" id="start-duel">開始 1v1 決鬥!</button>
            </div>
          </div>
        </div>
      </div>
    `;

    this.uiLayer.querySelector('#pick-naruto')?.addEventListener('click', () => {
      audio.playSfx('uiClick');
      this.selectedChar = 'naruto';
      this.renderMainMenu();
    });
    this.uiLayer.querySelector('#pick-sasuke')?.addEventListener('click', () => {
      audio.playSfx('uiClick');
      this.selectedChar = 'sasuke';
      this.renderMainMenu();
    });

    this.uiLayer.querySelectorAll<HTMLButtonElement>('[data-scroll]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playSfx('uiClick');
        this.selectedScroll = btn.dataset.scroll as ScrollId;
        this.renderMainMenu();
      });
    });

    this.uiLayer.querySelectorAll<HTMLButtonElement>('[data-diff]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playSfx('uiClick');
        this.selectedDifficulty = btn.dataset.diff as AiDifficulty;
        this.renderMainMenu();
      });
    });

    this.uiLayer.querySelector('#start-duel')?.addEventListener('click', () => {
      audio.playSfx('uiClick');
      this.startBattle('vs_ai');
    });

    this.uiLayer.querySelector('#start-practice')?.addEventListener('click', () => {
      audio.playSfx('uiClick');
      this.startBattle('practice');
    });
  }

  private startBattle(mode: GameMode) {
    const enemyChar: CharacterId = this.selectedChar === 'naruto' ? 'sasuke' : 'naruto';
    const enemyScrolls: ScrollId[] = ['bati', 'qixuan', 'san', 'leidian'];
    const enemyScroll = enemyScrolls[Math.floor(Math.random() * enemyScrolls.length)];

    const config: MatchConfig = {
      corePreview: CORE_PREVIEW,
      mode,
      playerChar: this.selectedChar,
      enemyChar,
      playerScroll: this.selectedScroll,
      enemyScroll,
      difficulty: this.selectedDifficulty,
    };

    this.battleState = createBattleState(config);
    this.modalShownForMatchOver = false;
    this.modalLayer.innerHTML = '';
    this.input.reset();

    this.uiLayer.innerHTML = `<div class="battle-hud" id="battle-hud"></div><div class="rebuild-notice">${MIDDLE_STUDY?'中路普攻驗收｜J 四段 · 30 張人物姿勢 · 其他招式沿用':PALM_STUDY?'螺旋丸時序測試｜中路 J 第四擊 · 過渡畫未完成':CORE_PREVIEW?'V5｜↑＋J 騰空 · ↓＋J 黑棒掃地 · K防反 · L尾獸 · E切換':'V2.2 測試｜全屏演出未完成'}</div>`;
    const hudEl = document.getElementById('battle-hud')!;
    this.hud = new BattleHudController(hudEl, this.battleState, this.input, {
      onTogglePause: () => this.togglePause(),
      onShowMovelist: () => this.showMovelistModal(),
      onResetPositions: () => {
        if (!this.battleState) return;
        const fresh=createBattleState(this.battleState.config);
        this.battleState.p1=fresh.p1;this.battleState.p2=fresh.p2;
        this.battleState.projectiles=[];this.battleState.logs=[];this.battleState.particles=[];
        this.battleState.damageNumbers=[];this.battleState.debugHitboxes=[];this.battleState.cutin=null;
        this.battleState.hitstopTimer=0;this.battleState.slowMoTimer=0;
        this.battleState.ultimateFreezeTimer=0;this.battleState.impactFrameTimer=0;
        this.battleState.flashAlpha=0;this.battleState.trauma=0;
        this.input.reset();
      },
    });

    audio.startBgm();
    this.startLoop();
  }

  private showMovelistModal() {
    if (!this.battleState) return;
    this.input.reset();
    this.battleState.paused = true;
    const isNaruto = this.battleState.p1.charId === 'naruto';
    const html = CORE_PREVIEW&&isNaruto ? `<b>鳴人核心動作驗收 · 新繪像素已接入</b><br/>
      J：普攻；W／↑＋J真正起跳、空中追打及下擊；無上下方向＋J中路體術螺旋丸；S／↓＋J低重心黑棒掃地。命中後下一段可轉路。<br/>
      K短按：向前突進捉取。按住滿0.3秒進前向防護，擋到後霸體突進抓取連打；未擋到按J或滑普攻，出無霸體派生。抓空有收勢。<br/>
      L短按：當前尾獸技能；按住滿0.3秒蓄勢，可慢移，放手施放。磁遁持丸最多2.1秒自動出招；其他等待放手。<br/>
      E：九喇嘛→守鶴→孫悟空→穆王。切換保留L剩餘冷卻。<br/>
      U替身、O秘卷、H通靈。兩個新組合技及新奧義動畫本輪未接入；I沿用舊參考奧義。<br/>
      練習場可近身重置、讓對手出拳、慢放、逐格及顯示判定。<br/>
      <small>尺寸、霸體、抓取與冷卻屬本作測試規則；人物與忍術效果採獨立新繪PNG，程式控制幀序、位置及判定。</small>` : `<b>短按／長按300ms放手／由技能滑到普攻</b><br/>
      ${isNaruto ? 'K：影分身螺旋丸／大玉螺旋丸／查克拉手臂<br/>L：熔遁螺旋手裏劍／磁遁螺旋丸／沸遁怪力' : 'K：草薙劍千鳥／千鳥銳槍／千鳥流<br/>L：加具土命／須佐炎遁箭／天手力追斬'}<br/>
      鍵盤滑普攻：按住K或L再按J。觸控滑出按鈕取消。<br/>
      <b>組合技：</b>K+L在120ms內同按，或兩技能互滑；E亦可快捷施放。需兩技就緒、2奧義點，兩技冷卻18秒；鳴人命中後抓取段不可替，佐助分段留替身窗口。<br/>
      <b>奧義：</b>I，消耗4點。普攻J、替身U、秘卷O、通靈H。<br/>
      同技能三分支共享10／12秒冷卻；鳴人磁遁另耗1點，封替身1秒。<br/>
      <small>按漫畫能力及手遊操作節奏改編；分支與組合為本作編排。</small>`;

    this.modalLayer.innerHTML = `
      <div class="modal-overlay">
        <div class="modal-card">
          <h2>${isNaruto ? '六道鳴人' : '輪迴眼佐助'} · 機制與出招表</h2>
          <div class="movelist-table">${html}</div>
          <div class="modal-actions">
            <button class="btn-primary" id="close-moves">回到戰鬥</button>
          </div>
        </div>
      </div>
    `;
    this.modalLayer.querySelector('#close-moves')?.addEventListener('click', () => {
      audio.playSfx('uiClick');
      if (this.battleState) this.battleState.paused = false;
      this.modalLayer.innerHTML = '';
    });
  }

  private togglePause() {
    if (!this.battleState || this.battleState.phase === 'match_over') return;
    this.input.reset();
    this.battleState.paused = !this.battleState.paused;
    if (this.battleState.paused) {
      this.showModal(
        '遊戲暫停',
        'WASD 走位 · J 5A · K/L 短按・長按・滑J · K+L組合 · I 奧義 · U 替身 · O 秘卷 · H 通靈',
        [
          { label: '繼續戰鬥', primary: true, onClick: () => this.togglePause() },
          { label: '查看機制與出招表', primary: false, onClick: () => this.showMovelistModal() },
          {
            label: '重新開局',
            primary: false,
            onClick: () => this.startBattle(this.battleState!.config.mode),
          },
          { label: '返回選角菜單', primary: false, onClick: () => this.renderMainMenu() },
        ]
      );
    } else {
      this.modalLayer.innerHTML = '';
    }
  }

  private showModal(
    title: string,
    subtitle: string,
    buttons: { label: string; primary: boolean; onClick: () => void }[]
  ) {
    this.modalLayer.innerHTML = `
      <div class="modal-overlay">
        <div class="modal-card">
          <h2>${title}</h2>
          <p>${subtitle}</p>
          <div class="modal-actions">
            ${buttons
              .map(
                (b, idx) =>
                  `<button class="${b.primary ? 'btn-primary' : 'btn-secondary'}" data-mbtn="${idx}">${b.label}</button>`
              )
              .join('')}
          </div>
        </div>
      </div>
    `;

    buttons.forEach((b, idx) => {
      this.modalLayer.querySelector(`[data-mbtn="${idx}"]`)?.addEventListener('click', () => {
        audio.playSfx('uiClick');
        b.onClick();
      });
    });
  }

  private startLoop() {
    this.stopLoop();
    this.lastTime = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;

      if (this.battleState) {
        this.sim.step(this.battleState, this.input, dt);
        this.renderBattle(this.battleState);
        this.hud?.update(this.battleState);

        if (this.battleState.phase === 'match_over' && !this.modalShownForMatchOver) {
          this.modalShownForMatchOver = true;
          const winnerText = getWinnerLabel(this.battleState);
          this.showModal(
            winnerText,
            `最終比分 ${this.battleState.p1Wins} : ${this.battleState.p2Wins}`,
            [
              {
                label: '再來一局',
                primary: true,
                onClick: () => this.startBattle(this.battleState!.config.mode),
              },
              { label: '返回選角菜單', primary: false, onClick: () => this.renderMainMenu() },
            ]
          );
        }
      }

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private stopLoop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  private renderBattle(state: BattleState) {
    const ctx = this.ctx;
    ctx.save();
    ctx.imageSmoothingEnabled = false;

    // Trauma² smooth summed-sine camera shake + Finisher Zoom!
    if (state.cameraZoom > 1.002) {
      ctx.translate(VIEW_WIDTH / 2, VIEW_HEIGHT / 2);
      ctx.scale(state.cameraZoom, state.cameraZoom);
      ctx.translate(-VIEW_WIDTH / 2, -VIEW_HEIGHT / 2);
    }

    if (state.trauma > 0.005) {
      const shake = state.trauma * state.trauma;
      const sx = 14 * shake * Math.sin(state.traumaTime * 1.7);
      const sy = 9 * shake * Math.sin(state.traumaTime * 2.3);
      ctx.translate(Math.round(sx), Math.round(sy));
    }

    // 1. Final Valley Stage
    renderStage(ctx, state);

    // 2. Depth-sorted 2.5D entities (Fighters, Meditation Clones, Kunai Markers, Logs, Projectiles)
    const drawList: { y: number; draw: () => void }[] = [
      { y: state.p1.y, draw: () => renderFighter(ctx, state.p1, state.cameraX) },
      { y: state.p2.y, draw: () => renderFighter(ctx, state.p2, state.cameraX) },
    ];
    for (const f of [state.p1, state.p2]) {
      if (f.meditationClone) {
        const mc = f.meditationClone;
        drawList.push({
          y: mc.y,
          draw: () => renderMeditationClone(ctx, mc, state.cameraX, state.timeElapsed),
        });
      }
      if (f.kunaiMarker) {
        const km = f.kunaiMarker;
        drawList.push({
          y: km.y - 2,
          draw: () => renderKunaiMarker(ctx, km, state.cameraX, state.timeElapsed),
        });
      }
    }
    for (const log of state.logs) {
      drawList.push({ y: log.y, draw: () => renderSubLog(ctx, log, state.cameraX) });
    }
    for (const proj of state.projectiles) {
      drawList.push({ y: proj.y + 4, draw: () => renderProjectile(ctx, proj, state.cameraX) });
    }
    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) {
      item.draw();
    }

    // 3. Particles, Damage Numbers, Combo Counter & Cut-in Banners
    renderParticlesAndOverlay(ctx, state);

    ctx.restore();
  }
}

const root = document.getElementById('app')!;
const app = new NarutoPixelGameApp(root);
app.boot();
