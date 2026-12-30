import { updateGrabs } from './grab';
import { controlNarutoCore, coreGuardHit, enableNarutoCore, updateNarutoCore } from '../characters/narutoCore';
import { normalCanCancel, startNormal, updateNormal } from '../characters/normalMoves';
import { MIDDLE_TIMELINES } from '../characters/middleTimeline';
import { castBranch, updateBranch } from '../characters/branchCombat';
import {
  castNarutoSkill1,
  castNarutoSkill2,
  castNarutoSubskill,
  castNarutoUltimate,
  startNarutoNormalAttack,
  updateNarutoNormalAttack,
  updateNarutoSkill1,
  updateNarutoSkill2,
  updateNarutoUltimate,
} from '../characters/narutoSixPaths';
import {
  castSasukeSkill1,
  castSasukeSkill2,
  castSasukeSubskill,
  castSasukeUltimate,
  startSasukeNormalAttack,
  updateSasukeNormalAttack,
  updateSasukeSkill1,
  updateSasukeSkill2,
  updateSasukeUltimate,
} from '../characters/sasukeRinnegan';
import { castScroll, SCROLL_META } from '../characters/scrolls';
import { castSummon } from '../characters/summons';
import { DuelAiController } from './ai';
import { audio } from './audio';
import {
  addTrauma,
  applyHit,
  endCombo,
  gainEyePower,
  gainOrb,
  getOpponent,
  spawnHitParticles,
  spawnTagPopup,
  trySubstitution,
} from './combat';
import { InputManager } from './input';
import { updateCamera, updateFighterPhysics } from './physics';
import {
  ActionButton,
  ARENA_MAX_Y,
  ARENA_MIN_Y,
  ARENA_WIDTH,
  BattleState,
  CharacterId,
  Fighter,
  MatchConfig,
  ScrollId,
} from './types';

function createFighter(
  id: 'p1' | 'p2',
  charId: CharacterId,
  scrollId: ScrollId,
  isPlayer: boolean
): Fighter {
  const isNaruto = charId === 'naruto';
  return {
    id,
    charId,
    name: isNaruto ? '漩渦鳴人' : '宇智波佐助',
    title: isNaruto ? '六道仙人模式' : '輪迴眼',
    isPlayer,
    x: id === 'p1' ? ARENA_WIDTH * 0.34 : ARENA_WIDTH * 0.62,
    y: 425,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    facing: id === 'p1' ? 1 : -1,

    hp: 1000,
    maxHp: 1000,
    displayHp: 1000,

    orbs: 2,
    maxOrbs: 4,
    subCd: 0,
    subMaxCd: 15,

    skill1Cd: 0,
    skill1MaxCd: isNaruto ? 9.5 : 9.0,
    skill1Phase: 0,
    skill1Window: 0,

    skill2Cd: 0,
    skill2MaxCd: isNaruto ? 10.5 : 11.0,
    skill2Phase: 0,
    skill2Window: 0,

    subskillCd: 0,
    subskillMaxCd: isNaruto ? 4.5 : 4.0,

    // Naruto S-tier mechanics
    truthOrbs: 6,
    truthOrbRegenTimer: 0,
    beastStyle: 'lava',
    boilBuffTimer: 0,
    kuramaFormTimer: 0,
    shieldTimer: 0,
    meditationClone: null,

    // Sasuke S-tier mechanics
    eyePower: 60,
    kunaiMarker: null,
    susanooFormTimer: 0,

    scrollId,
    scrollCd: 0,
    scrollMaxCd: SCROLL_META[scrollId].cd,

    summons: ['gamakichi', 'enma', 'panda'],
    summonIndex: 0,
    summonCd: 0,
    summonMaxCd: 12,

    superArmorTimer: 0,
    invincibleTimer: 0,
    counterTimer: 0,
    slowTimer: 0,
    burnTimer: 0,
    burnTickTimer: 0,
    atkBuffTimer: 0,
    subSealTimer: 0,
    paralyzeTimer: 0,

    protection: 0,
    protectionDecayTimer: 0,

    state: 'idle',
    stateTimer: 0,
    stateDuration: 0,
    animTime: 0,

    comboStep: 0,
    comboWindow: 0,
    queuedAttack: false,
    currentMoveId: '',
    moveHitApplied: false,
    moveSubFlags: {},

    comboStartedAt: 0, lastComboHits: 0, lastComboDamage: 0, lastComboDuration: 0, comboDamage: 0, reaction: 'body', turnTimer: 0, grabbedUntil: 0, grabbedBy: null, grabMoveId: '', grabOffset: 0, skillRootX: 0, skillRootY: 0,
    hitCount: 0,
    hitCounterTimer: 0,
    hitFlashTimer: 0,
    hitShakeTimer: 0,
    portraitShakeTimer: 0,
    squashX: 1,
    squashY: 1,
    afterimages: [],
  };
}

export function createBattleState(config: MatchConfig): BattleState {
  const p1 = createFighter('p1', config.playerChar, config.playerScroll, true);
  const p2 = createFighter('p2', config.enemyChar, config.enemyScroll, false);
  if(config.corePreview){enableNarutoCore(p1);enableNarutoCore(p2);}

  return {
    config,
    p1,
    p2,
    projectiles: [],
    logs: [],
    particles: [],
    damageNumbers: [],
    cutin: null,
    debugHitboxes: [],

    arenaWidth: ARENA_WIDTH,
    arenaMinY: ARENA_MIN_Y,
    arenaMaxY: ARENA_MAX_Y,
    cameraX: (ARENA_WIDTH - 960) * 0.45,
    cameraZoom: 1,

    hitstopTimer: 0,
    slowMoTimer: 0,
    impactFrameTimer: 0,
    impactFrameX: ARENA_WIDTH * 0.5,
    impactFrameY: 380,
    trauma: 0,
    traumaTime: 0,
    flashAlpha: 0,
    flashColor: '#ffffff',
    ultimateFreezeTimer: 0,

    roundTimer: 60,
    roundNumber: 1,
    p1Wins: 0,
    p2Wins: 0,
    phase: config.mode === 'practice' ? 'fight' : 'intro',
    phaseTimer: config.mode === 'practice' ? 0 : 1.35,
    winner: null,
    paused: false,
    timeElapsed: 0,

    practice: {
      aiMode: 'dummy',
      infiniteOrbs: false,
      noSkillCd: false,
      noSubCd: false,
      showHitboxes: false, speed: 1, inspectionPaused: false, stepFrames: 0, showInputs: true,
    },
  };
}

export function resetRound(state: BattleState) {
  const p1Orbs = state.p1.orbs;
  const p2Orbs = state.p2.orbs;
  state.p1 = createFighter('p1', state.config.playerChar, state.config.playerScroll, true);
  state.p2 = createFighter('p2', state.config.enemyChar, state.config.enemyScroll, false);
  if(state.config.corePreview){enableNarutoCore(state.p1);enableNarutoCore(state.p2);}
  state.p1.orbs = Math.max(2, p1Orbs);
  state.p2.orbs = Math.max(2, p2Orbs);
  state.projectiles = [];
  state.logs = [];
  state.particles = [];
  state.damageNumbers = [];
  state.cutin = null;
  state.debugHitboxes=[];state.hitstopTimer=0;state.slowMoTimer=0;state.ultimateFreezeTimer=0;state.impactFrameTimer=0;state.flashAlpha=0;state.trauma=0;
  state.roundTimer = 60;
  state.phase = 'intro';
  state.phaseTimer = 1.35;
}

export class BattleSimulation {
  private ai = new DuelAiController();

  private accumulator=0;
  private fixedState: BattleState | null=null;
  public step(state: BattleState, input: InputManager, realDt: number) {
    if(this.fixedState!==state) {this.fixedState=state;this.accumulator=0;}
    if(state.paused) {this.accumulator=0;return;}
    if(state.config.mode==='practice' && state.practice.inspectionPaused) {
      this.accumulator=0;
      if(state.practice.stepFrames>0){state.practice.stepFrames--;this.fixedStep(state,input,1/60);}
      return;
    }
    this.accumulator+=Math.min(.1,Math.max(0,realDt))*(state.config.mode==='practice'?state.practice.speed:1);
    while(this.accumulator+1e-9>=1/60){this.accumulator-=1/60;this.fixedStep(state,input,1/60);}
  }
  private fixedStep(state: BattleState, input: InputManager, realDt: number) {
    if (state.paused) return;

    // Input, Impact Frame & Trauma shake ALWAYS run in real time (never freeze during hitstop!)
    input.tick(realDt);
    state.traumaTime += realDt * 34;
    if (state.trauma > 0) {
      state.trauma = Math.max(0, state.trauma - realDt * 1.45);
    }
    if (state.impactFrameTimer > 0) {
      state.impactFrameTimer = Math.max(0, state.impactFrameTimer - realDt);
    }
    if (state.flashAlpha > 0) {
      state.flashAlpha = Math.max(0, state.flashAlpha - realDt * 1.5);
    }
    if (state.cutin) {
      state.cutin.life += realDt;
      if (state.cutin.life >= state.cutin.maxLife) {
        state.cutin = null;
      }
    }

    if (state.ultimateFreezeTimer > 0) {
      state.ultimateFreezeTimer = Math.max(0, state.ultimateFreezeTimer - realDt);
      return;
    }

    if (state.hitstopTimer > 0) {
      state.hitstopTimer = Math.max(0, state.hitstopTimer - realDt);
      return;
    }

    // Finisher Slow-Motion!
    let dt = realDt;
    if (state.slowMoTimer > 0) {
      state.slowMoTimer = Math.max(0, state.slowMoTimer - realDt);
      dt = realDt * 0.34;
    }

    state.timeElapsed += dt;

    // Practice mode cheats
    if (state.config.mode === 'practice') {
      if (state.practice.infiniteOrbs) {
        state.p1.orbs = 4;
        state.p1.truthOrbs = state.p1.core?9:6;
        state.p1.eyePower = 100;
      }
      if (state.practice.noSubCd) {
        state.p1.subCd = 0;
      }
      if (state.practice.noSkillCd) {
        state.p1.skill1Cd = Math.min(state.p1.skill1Cd, 0.25);
        state.p1.skill2Cd = Math.min(state.p1.skill2Cd, 0.25);
        state.p1.subskillCd = Math.min(state.p1.subskillCd, 0.25);
        state.p1.scrollCd = Math.min(state.p1.scrollCd, 0.25);
      }
    }

    if (state.phase === 'intro') {
      state.phaseTimer -= realDt;
      updateCamera(state, realDt);
      if (state.phaseTimer <= 0) {
        state.phase = 'fight';
        audio.playSfx('uiClick');
      }
      return;
    }

    if (state.phase === 'round_over') {
      state.phaseTimer -= realDt;
      this.updateVisualsOnly(state, dt);
      if (state.phaseTimer <= 0) {
        if (state.p1Wins >= 2 || state.p2Wins >= 2) {
          state.phase = 'match_over';
          state.winner = state.p1Wins >= 2 ? 'p1' : 'p2';
        } else {
          state.roundNumber += 1;
          resetRound(state);
        }
      }
      return;
    }

    if (state.phase === 'match_over') {
      this.updateVisualsOnly(state, dt);
      return;
    }

    if (state.config.mode !== 'practice') {
      state.roundTimer = Math.max(0, state.roundTimer - dt);
    }

    // 1. Player Input
    const move = input.getMoveVector();
    let playerAction: ActionButton | null = null;
    let playerHeld = false;
    let playerVariant: 'tap' | 'hold' | 'slide' | 'combo' | undefined;
    const priorityOrder: ActionButton[] = [
      'sub',
      'subskill',
      'ultimate',
      'skill1',
      'skill2',
      'scroll',
      'summon',
      'attack',
    ];
    for (const btn of priorityOrder) {
      if(state.p1.state==='attack' && btn!=='attack' && btn!=='sub' && !normalCanCancel(state.p1)) continue;
      const consumed = input.consumeAction(btn);
      if (consumed) {
        playerAction = consumed.action;
        playerHeld = consumed.held;
        playerVariant = consumed.variant;
        break;
      }
    }
    if (
      !playerAction &&
      input.isAttackHeld() &&
      (state.p1.state === 'idle' || state.p1.state === 'move' ||
      (state.p1.state === 'attack' && state.p1.stateTimer > state.p1.stateDuration * 0.52))
    ) {
      playerAction = 'attack';
    }
    this.handleFighterControl(state, state.p1, move.x, move.y, playerAction, playerHeld, playerVariant,input);

    // 2. AI Control
    const aiCmd = this.ai.compute(state, state.p2, state.p1, dt);
    this.handleFighterControl(state, state.p2, aiCmd.moveX, aiCmd.moveY, aiCmd.action, aiCmd.held);

    // 3. Update fighters
    this.updateFighter(state, state.p1, dt);
    this.updateFighter(state, state.p2, dt);


    // 4. Update projectiles, beam clashes & Preta Path/Shield absorbs
    this.updateProjectiles(state, dt);
    updateGrabs(state);
    for(const victim of [state.p1,state.p2]) {
      if(['idle','move','wakeup','dead'].includes(victim.state) || victim.invincibleTimer>0) {
        endCombo(getOpponent(state,victim.id),state.timeElapsed);
      }
    }


    // 5. Update visuals
    this.updateVisualsOnly(state, dt);

    // 6. Check Round End
    if (state.config.mode !== 'practice') {
      if (state.p1.state === 'dead' || state.p2.state === 'dead' || state.roundTimer <= 0) {
        if (state.p1.hp > state.p2.hp) state.p1Wins += 1;
        else if (state.p2.hp > state.p1.hp) state.p2Wins += 1;
        else {
          state.p1Wins += 1;
          state.p2Wins += 1;
        }
        state.phase = 'round_over';
        state.phaseTimer = 2.0;
      }
    }
  }

  private handleFighterControl(
    state: BattleState,
    f: Fighter,
    moveX: number,
    moveY: number,
    action: ActionButton | null,
    held: boolean,
    variant?: 'tap' | 'hold' | 'slide' | 'combo',
    input?: InputManager
  ) {
    if (f.state === 'dead') return;

    if (action === 'sub') {
      trySubstitution(state, f);
      return;
    }

    if(f.grabbedUntil>state.timeElapsed)return;
    if(controlNarutoCore(state,f,moveX,moveY,action,held,variant,input))return;

    const canActFree = f.state === 'idle' || f.state === 'move';
    const canSkillCancel = canActFree || (f.state === 'attack' && normalCanCancel(f));
    // Dedicated Subskill (E) can cancel attack OR skill recovery (just like modern Naruto Mobile!)
    const canSubskillCancel =
      canSkillCancel || f.state === 'skill1' || f.state === 'skill2';

    if (canSkillCancel && (action === 'skill1' || action === 'skill2' || action === 'subskill' || action === 'ultimate')) {
      const branch = action === 'subskill' ? 'combo' : variant ?? (held ? 'hold' : 'tap');
      if (castBranch(state, f, action === 'skill2' ? 2 : action === 'ultimate' ? 3 : 1, branch)) return;
    }

    if (action === 'scroll' && canSkillCancel) {
      if (castScroll(state, f)) return;
    }

    if (action === 'summon' && canSkillCancel) {
      if (castSummon(state, f)) return;
    }

    if (action === 'attack') {
      if (canActFree) {
        startNormal(state, f);
        return;
      } else if (f.state === 'attack' && f.stateTimer >= f.stateDuration * 0.35) {
        f.queuedAttack = true;
      }
    }

    // 2.5D Movement
    if (canActFree) {
      let speedBoost = 1.0;
      if (f.superArmorTimer > 0) speedBoost += 0.14;
      if (f.boilBuffTimer > 0) speedBoost += 0.22;
      if (f.kuramaFormTimer > 0 || f.susanooFormTimer > 0) speedBoost += 0.12;
      const slowMult = f.slowTimer > 0 ? 0.55 : 1.0;

      if (Math.abs(moveX) > 0.08 || Math.abs(moveY) > 0.08) {
        f.state = 'move';
        f.vx = moveX * 275 * speedBoost * slowMult;
        f.vy = moveY * 162 * speedBoost * slowMult;
        if (Math.abs(moveX) > 0.12) {
          const newFacing=moveX>0?1:-1;
          if(f.facing!==newFacing)f.turnTimer=.12;
          f.facing = newFacing;
        }
      } else {
        f.state = 'idle';
        f.vx = 0;
        f.vy = 0;
      }
    }
  }

  private updateFighter(state: BattleState, f: Fighter, dt: number) {
    f.animTime += dt;
    f.turnTimer=Math.max(0,f.turnTimer-dt);
    f.stateTimer += dt;

    if (f.displayHp > f.hp) {
      f.displayHp = Math.max(f.hp, f.displayHp - dt * 260);
    } else {
      f.displayHp = f.hp;
    }

    // Cooldowns
    if (f.subCd > 0) f.subCd = Math.max(0, f.subCd - dt);
    if (f.skill1Cd > 0) f.skill1Cd = Math.max(0, f.skill1Cd - dt);
    if (f.skill2Cd > 0) f.skill2Cd = Math.max(0, f.skill2Cd - dt);
    if (f.subskillCd > 0) f.subskillCd = Math.max(0, f.subskillCd - dt);
    if (f.scrollCd > 0) f.scrollCd = Math.max(0, f.scrollCd - dt);
    if (f.summonCd > 0) f.summonCd = Math.max(0, f.summonCd - dt);

    // Naruto 6 Truth-Seeking Orb regeneration + Meditation Clone
    if (f.charId === 'naruto') {
      const maxTruthOrbs=f.core?9:6;
      if (f.truthOrbs < maxTruthOrbs) {
        f.truthOrbRegenTimer += dt;
        if (f.truthOrbRegenTimer >= 2.5) {
          f.truthOrbRegenTimer = 0;
          f.truthOrbs = Math.min(maxTruthOrbs, f.truthOrbs + 1);
        }
      }
      if (f.meditationClone) {
        f.meditationClone.timer += dt;
        if (f.meditationClone.timer >= f.meditationClone.maxTimer) {
          // Nature Energy Charged! Full 6 Orbs + 1 Ultimate Orb + Atk Buff!
          f.truthOrbs = 6;
          gainOrb(f, 1);
          f.atkBuffTimer = Math.max(f.atkBuffTimer, 8.0);
          spawnHitParticles(state, f.meditationClone.x, f.meditationClone.y, 26, '#fde047', 18);
          spawnTagPopup(state, f.x, f.y, 92, '自然能量聚滿 · +1豆!', '#fde047', 1.25);
          f.meditationClone = null;
        }
      }
    }

    // Sasuke Rinnegan Eye Power regen + Kunai Marker expiration
    if (f.charId === 'sasuke') {
      f.eyePower = Math.min(100, f.eyePower + dt * 6.5);
      if (f.kunaiMarker) {
        f.kunaiMarker.timer += dt;
        if (f.kunaiMarker.timer >= f.kunaiMarker.maxTimer) {
          f.kunaiMarker = null;
        }
      }
    }

    // 2-stage windows
    if (f.skill1Window > 0) {
      f.skill1Window -= dt;
      if (f.skill1Window <= 0) {
        f.skill1Window = 0;
        f.skill1Phase = 0;
        f.skill1Cd =
          state.config.mode === 'practice' && state.practice.noSkillCd ? 0.4 : f.skill1MaxCd;
      }
    }
    if (f.skill2Window > 0) {
      f.skill2Window -= dt;
      if (f.skill2Window <= 0) {
        f.skill2Window = 0;
        f.skill2Phase = 0;
        f.skill2Cd =
          state.config.mode === 'practice' && state.practice.noSkillCd ? 0.4 : f.skill2MaxCd;
      }
    }

    if (f.comboWindow > 0) {
      f.comboWindow = Math.max(0, f.comboWindow - dt);
      if (f.comboWindow === 0) f.comboStep = 0;
    }

    // Buff & status timers
    if (f.superArmorTimer > 0) f.superArmorTimer = Math.max(0, f.superArmorTimer - dt);
    if (f.invincibleTimer > 0) f.invincibleTimer = Math.max(0, f.invincibleTimer - dt);
    if (f.counterTimer > 0) f.counterTimer = Math.max(0, f.counterTimer - dt);
    if (f.shieldTimer > 0) f.shieldTimer = Math.max(0, f.shieldTimer - dt);
    if (f.boilBuffTimer > 0) f.boilBuffTimer = Math.max(0, f.boilBuffTimer - dt);
    if (f.kuramaFormTimer > 0) f.kuramaFormTimer = Math.max(0, f.kuramaFormTimer - dt);
    if (f.susanooFormTimer > 0) f.susanooFormTimer = Math.max(0, f.susanooFormTimer - dt);
    if (f.slowTimer > 0) f.slowTimer = Math.max(0, f.slowTimer - dt);
    if (f.atkBuffTimer > 0) f.atkBuffTimer = Math.max(0, f.atkBuffTimer - dt);
    if (f.subSealTimer > 0) f.subSealTimer = Math.max(0, f.subSealTimer - dt);
    if (f.paralyzeTimer > 0) f.paralyzeTimer = Math.max(0, f.paralyzeTimer - dt);
    if (f.hitFlashTimer > 0) f.hitFlashTimer = Math.max(0, f.hitFlashTimer - dt);
    if (f.hitShakeTimer > 0) f.hitShakeTimer = Math.max(0, f.hitShakeTimer - dt);
    if (f.portraitShakeTimer > 0) f.portraitShakeTimer = Math.max(0, f.portraitShakeTimer - dt);

    if (f.hitCounterTimer > 0) {
      f.hitCounterTimer -= dt;
      if (f.hitCounterTimer <= 0) { f.hitCount = 0; f.comboDamage=0; }
    }

    if (f.protectionDecayTimer > 0) {
      f.protectionDecayTimer -= dt;
    } else if (f.protection > 0 && f.state !== 'hitstun' && f.state !== 'launched') {
      f.protection = Math.max(0, f.protection - dt * 55);
    }

    if (f.burnTimer > 0) {
      f.burnTimer = Math.max(0, f.burnTimer - dt);
      f.burnTickTimer += dt;
      if (f.burnTickTimer >= 0.5) {
        f.burnTickTimer = 0;
        if (f.hp > 1 && f.state !== 'dead') {
          f.hp = Math.max(1, f.hp - 12);
          state.damageNumbers.push({
            x: f.x + (Math.random() - 0.5) * 16,
            y: f.y,
            z: f.z + 52,
            text: '-12',
            color: '#fb923c',
            life: 0,
            maxLife: 0.55,
            scale: 0.92,
          });
        }
      }
    }

    updateGrabs(state);

    // Active move updates
    if(updateNarutoCore(state,f,dt)) {
      // The core preview owns these action timelines, including live held states.
    } else if (f.currentMoveId.startsWith('v2_') && ['skill1', 'skill2', 'ultimate'].includes(f.state)) {
      updateBranch(state, f);
    } else if (f.state === 'attack') {
      updateNormal(state, f);
    } else if (f.state === 'skill1') {
      if (f.charId === 'naruto') updateNarutoSkill1(state, f);
      else updateSasukeSkill1(state, f);
    } else if (f.state === 'skill2') {
      if (f.charId === 'naruto') updateNarutoSkill2(state, f);
      else updateSasukeSkill2(state, f);
    } else if (f.state === 'ultimate') {
      if (f.charId === 'naruto') updateNarutoUltimate(state, f);
      else updateSasukeUltimate(state, f);
    }

    // Core normals connect at an authored hit-confirm window instead of waiting
    // through every recovery pose. Whiffs retain their full recovery.
    if(f.core&&f.state==='attack'&&f.queuedAttack&&normalCanCancel(f)&&
       f.stateTimer>=(f.core.route==='middle'?MIDDLE_TIMELINES[f.comboStep-1].link:f.stateDuration*.7)&&f.comboStep<(f.core.route==='middle'?4:3))startNormal(state,f);

    if (
      (f.state === 'attack' ||
        f.state === 'skill1' ||
        f.state === 'skill2' ||
        f.state === 'subskill' ||
        f.state === 'ultimate' ||
        f.state === 'hitstun' ||
        f.state === 'knockdown' ||
        f.state === 'wakeup') &&
      f.stateTimer >= f.stateDuration && f.grabbedUntil<=state.timeElapsed
    ) {
      if (f.state === 'attack' && f.queuedAttack && f.moveSubFlags.confirmed) {
        startNormal(state, f);
      } else if (f.state === 'knockdown') {
        f.state = 'wakeup';
        f.stateTimer = 0;
        f.stateDuration = 0.24;
        f.invincibleTimer = Math.max(f.invincibleTimer, 0.7);
        f.protection = 0;
      } else {
        f.state = 'idle';
        f.stateTimer = 0;
      }
    }

    // Emit crisp water splash droplets when sprinting or dashing across Final Valley water!
    if(f.core&&f.z===0&&Math.abs(f.vx)>210&&Math.floor(f.animTime*10)!==Math.floor((f.animTime-dt)*10)){
      state.particles.push({x:f.x-f.facing*18,y:f.y,z:12,vx:0,vy:0,vz:0,size:48,color:'#ffffff',alpha:.45,life:0,maxLife:.2,kind:'core_steam'});
    }
    if (!f.core && f.z === 0 && Math.abs(f.vx) > 210 && Math.random() < 0.38) {
      state.particles.push({
        x: f.x - f.facing * 10 + (Math.random() - 0.5) * 14,
        y: f.y + 2,
        z: 3,
        vx: -f.vx * 0.22 + (Math.random() - 0.5) * 40,
        vy: (Math.random() - 0.5) * 16,
        vz: 75 + Math.random() * 85,
        size: 3 + Math.random() * 3,
        color: '#e0f2fe',
        alpha: 0.85,
        life: 0,
        maxLife: 0.26 + Math.random() * 0.12,
        gravity: 440,
        kind: 'pixel',
      });
    }

    // Emit high-speed motion afterimages during fast attacks & skills!
    if (
      !f.core && (f.state === 'attack' || f.state === 'skill1' || f.state === 'skill2' || f.state === 'ultimate') &&
      f.stateTimer >= f.stateDuration * 0.2 &&
      f.stateTimer <= f.stateDuration * 0.56 &&
      Math.floor(f.animTime * 45) % 2 === 0
    ) {
      f.afterimages.push({
        x: f.x,
        y: f.y,
        z: f.z,
        facing: f.facing,
        alpha: 0.62,
        color: f.charId === 'naruto' ? '#fbbf24' : '#a855f7',
        state: f.state,
      });
    }

    if(f.grabbedUntil<=state.timeElapsed) updateFighterPhysics(f, dt, state);

    for (let i = f.afterimages.length - 1; i >= 0; i--) {
      f.afterimages[i].alpha -= dt * 3.2;
      if (f.afterimages[i].alpha <= 0) f.afterimages.splice(i, 1);
    }
  }

  private updateProjectiles(state: BattleState, dt: number) {
    // Final Valley Beam Clash check between opposing high-power projectiles!
    for (let i = state.projectiles.length - 1; i >= 0; i--) {
      const a = state.projectiles[i];
      if (!a || !a.clashPower) continue;
      for (let j = i - 1; j >= 0; j--) {
        const b = state.projectiles[j];
        if (!b || !b.clashPower || a.ownerId === b.ownerId) continue;
        if (Math.abs(a.x - b.x) < (a.radiusX + b.radiusX) * 0.75 && Math.abs(a.y - b.y) < 65) {
          const midX = (a.x + b.x) * 0.5;
          const midY = (a.y + b.y) * 0.5;
          addTrauma(state, 0.7);
          state.flashAlpha = 0.35;
          state.flashColor = '#ffffff';
          audio.playSfx('ko');
          spawnHitParticles(state, midX, midY, 36, '#fde047', 16);
          spawnHitParticles(state, midX, midY, 36, '#c084fc', 16);
          spawnTagPopup(state, midX, midY, 96, '忍術對波!!', '#ffffff', 1.3);
          if (a.clashPower <= b.clashPower) a.life = a.maxLife;
          if (b.clashPower <= a.clashPower) b.life = b.maxLife;
        }
      }
    }

    for (let i = state.projectiles.length - 1; i >= 0; i--) {
      const p = state.projectiles[i];
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z = Math.max(0, p.z + p.vz * dt);
      p.rotation += dt * 15;
      p.hitTimer -= dt;

      if (p.kind === 'qixuan_vortex' || p.kind === 'chidori_stream') {
        const owner = p.ownerId === 'p1' ? state.p1 : state.p2;
        p.x = owner.x;
        p.y = owner.y;
      }

      // Check Preta Path (Sasuke Susanoo counter) or Naruto Truth-Seeking Shield projectile absorb!
      const opp = getOpponent(state, p.ownerId);
      if(!p.isUltimate&&Math.abs(opp.x-p.x)<p.radiusX+32&&Math.abs(opp.y-p.y)<p.radiusY+22&&Math.abs(opp.z+35-p.z)<p.radiusZ+35&&coreGuardHit(state,opp,p.x,!!p.breakArmor,false)){
        state.projectiles.splice(i,1);continue;
      }
      if (
        !p.isUltimate &&
        (opp.counterTimer > 0 || opp.shieldTimer > 0) &&
        Math.abs(opp.x - p.x) < p.radiusX + 42 &&
        Math.abs(opp.y - p.y) < p.radiusY + 34
      ) {
        if (opp.charId === 'sasuke' && opp.counterTimer > 0) {
          gainOrb(opp, 1);
          gainEyePower(opp, 50);
          spawnTagPopup(state, opp.x, opp.y, 92, '餓鬼道·封術吸印 +1豆!', '#d8b4fe', 1.2);
          audio.playSfx('orbGain');
        } else {
          spawnTagPopup(state, opp.x, opp.y, 92, '求道玉抵消!', '#fde047', 1.15);
          audio.playSfx('scroll');
        }
        spawnHitParticles(state, p.x, p.y, 32, '#e2e8f0', 14);
        state.projectiles.splice(i, 1);
        continue;
      }

      if (p.hitTimer <= 0 && p.hitsRemaining > 0) {
        const didHit = applyHit(state, {
          ownerId: p.ownerId,
          moveId: p.id,
          x: p.x,
          y: p.y,
          z: p.z,
          rx: p.radiusX,
          ry: p.radiusY,
          rz: p.radiusZ,
          damage: p.damage,
          hitstun: 0.38,
          knockX: p.knockX,
          knockZ: p.knockZ,
          sweepGround: p.sweepGround,
          pullToX: p.pullStrength ? p.x : undefined,
          pullToY: p.pullStrength ? p.y : undefined,
          protectionAdd: p.protectionAdd,
          orbGain: p.orbOnHit && !p.orbGranted ? 1 : 0,
          breakArmor: p.breakArmor,
          isUltimate: p.isUltimate,
          applyBurn: p.applyBurn,
          applySlow: p.applySlow,
          applySubSeal: p.applySubSeal,
          applyParalyze: p.applyParalyze,
          hitstop: p.isUltimate ? 0.03 : 0.042,
          trauma: p.isUltimate ? 0.35 : 0.22,
          vfxColor: p.color,
        });

        if (didHit) {
          if(state.config.corePreview&&p.id.startsWith('core_projectile_')){
            // A projectile impact keeps its own energy silhouette rather than
            // disappearing into the ordinary orange melee spark.
            state.particles.push({x:p.x,y:p.y,z:p.z,vx:0,vy:0,vz:0,size:(p.visualWidth??100)*1.15,
              color:p.color,alpha:1,life:0,maxLife:.32,
              kind:p.kind==='super_bijuu_shuriken'?'core_bijuu_burst':'core_lava_burst'});
          }
          p.hitsRemaining -= 1;
          p.hitTimer = p.hitInterval;
          if (p.orbOnHit) p.orbGranted = true;

          if (
            p.kind === 'lava_shuriken' ||
            p.kind === 'magnet_rasengan' ||
            p.kind === 'giant_rasenshuriken' ||
            p.kind === 'super_bijuu_shuriken'
          ) {
            p.vx *= 0.22;
          }
        }
      }

      if (
        p.life >= p.maxLife ||
        (p.hitsRemaining <= 0 &&
          p.kind !== 'black_flame' &&
          p.kind !== 'chibaku_tensei' &&
          p.kind !== 'qixuan_vortex' &&
          p.kind !== 'lightning_bolt' &&
          p.kind !== 'panda_smash') ||
        p.x < -160 ||
        p.x > ARENA_WIDTH + 160
      ) {
        state.projectiles.splice(i, 1);
      }
    }
  }

  private updateVisualsOnly(state: BattleState, dt: number) {
    for (let i = state.logs.length - 1; i >= 0; i--) {
      const l = state.logs[i];
      l.life += dt;
      l.vz -= 980 * dt;
      l.z = Math.max(0, l.z + l.vz * dt);
      if (l.z > 0) l.rotation += dt * 10;
      else l.vz = Math.abs(l.vz) > 110 ? Math.abs(l.vz) * 0.35 : 0;
      if (l.life >= l.maxLife) state.logs.splice(i, 1);
    }

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.life += dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vz -= (pt.gravity ?? 0) * dt;
      pt.z = Math.max(0, pt.z + pt.vz * dt);
      if (pt.kind === 'ring') pt.size += dt * 360;
      if (pt.life >= pt.maxLife) state.particles.splice(i, 1);
    }

    for (let i = state.damageNumbers.length - 1; i >= 0; i--) {
      const d = state.damageNumbers[i];
      d.life += dt;
      d.z += dt * 52;
      if (d.life >= d.maxLife) state.damageNumbers.splice(i, 1);
    }

    for (let i = state.debugHitboxes.length - 1; i >= 0; i--) {
      state.debugHitboxes[i].life -= dt;
      if (state.debugHitboxes[i].life <= 0) state.debugHitboxes.splice(i, 1);
    }

    updateCamera(state, dt);
  }
}

export function getWinnerLabel(state: BattleState): string {
  if (state.winner === 'p1') return `${state.p1.name}【${state.p1.title}】獲勝!`;
  if (state.winner === 'p2') return `${state.p2.name}【${state.p2.title}】獲勝!`;
  return '平手!';
}
