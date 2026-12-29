import { ActionButton, AiDifficulty, BattleState, Fighter } from './types';

export interface AiCommand {
  moveX: number;
  moveY: number;
  action: ActionButton | null;
  held: boolean;
}

interface AiProfile {
  thinkInterval: number;
  aggression: number;
  subChance: number;
  skillChance: number;
  holdSkillChance: number;
  subskillChance: number;
  ultChance: number;
  scrollChance: number;
  summonChance: number;
  yTrackSpeed: number;
  openingGrace: number; // Neutral footsies grace period at round start!
}

const PROFILES: Record<AiDifficulty, AiProfile> = {
  genin: {
    thinkInterval: 0.44,
    aggression: 0.36,
    subChance: 0.25,
    skillChance: 0.24,
    holdSkillChance: 0.15,
    subskillChance: 0.15,
    ultChance: 0.45,
    scrollChance: 0.12,
    summonChance: 0.14,
    yTrackSpeed: 0.55,
    openingGrace: 3.5,
  },
  chunin: {
    thinkInterval: 0.28,
    aggression: 0.52,
    subChance: 0.46,
    skillChance: 0.38,
    holdSkillChance: 0.28,
    subskillChance: 0.26,
    ultChance: 0.65,
    scrollChance: 0.2,
    summonChance: 0.2,
    yTrackSpeed: 0.72,
    openingGrace: 2.4,
  },
  anbu: {
    thinkInterval: 0.16,
    aggression: 0.74,
    subChance: 0.72,
    skillChance: 0.6,
    holdSkillChance: 0.45,
    subskillChance: 0.45,
    ultChance: 0.85,
    scrollChance: 0.42,
    summonChance: 0.42,
    yTrackSpeed: 0.9,
    openingGrace: 1.2,
  },
  kage: {
    thinkInterval: 0.09,
    aggression: 0.9,
    subChance: 0.9,
    skillChance: 0.78,
    holdSkillChance: 0.6,
    subskillChance: 0.62,
    ultChance: 0.95,
    scrollChance: 0.6,
    summonChance: 0.6,
    yTrackSpeed: 1.0,
    openingGrace: 0.4,
  },
};

export class DuelAiController {
  private thinkTimer = 0;
  private strafeDir = 1;
  private strafeTimer = 0;

  public compute(state: BattleState, ai: Fighter, player: Fighter, dt: number): AiCommand {
    if (state.config.mode === 'practice' && state.practice.aiMode !== 'fight') {
      return { moveX: 0, moveY: 0, action: null, held: false };
    }

    const prof = PROFILES[state.config.difficulty];
    this.thinkTimer -= dt;
    this.strafeTimer -= dt;
    if (this.strafeTimer <= 0) {
      this.strafeDir = Math.random() < 0.5 ? -1 : 1;
      this.strafeTimer = 0.9 + Math.random() * 1.1;
    }

    const dx = player.x - ai.x;
    const dy = player.y - ai.y;
    const distX = Math.abs(dx);
    const distY = Math.abs(dy);
    const roundElapsed = 60 - state.roundTimer;

    // 1. Defensive Substitution when getting comboed
    if (
      (ai.state === 'hitstun' || ai.state === 'launched') &&
      ai.subCd <= 0 && ai.orbs >= 1 && ai.grabbedUntil <= state.timeElapsed &&
      ai.subSealTimer <= 0 &&
      this.thinkTimer <= 0
    ) {
      this.thinkTimer = prof.thinkInterval;
      if (Math.random() < prof.subChance && (player.hitCount >= 3 || ai.hp < ai.maxHp * 0.45)) {
        return { moveX: 0, moveY: 0, action: 'sub', held: false };
      }
      return { moveX: 0, moveY: 0, action: null, held: false };
    }

    // 2. Continue 5A combo if already attacking close
    if (ai.state === 'attack' && distX < 135 && distY < 44 ) {
      if (this.thinkTimer <= 0) {
        this.thinkTimer = prof.thinkInterval * 0.72;
        return { moveX: Math.sign(dx), moveY: 0, action: 'attack', held: false };
      }
    }

    // 3. Neutral Y-axis footsies & spacing
    let moveX = 0;
    let moveY = 0;
    if (distX > 125) {
      moveX = Math.sign(dx) * (roundElapsed < prof.openingGrace ? 0.65 : 1.0);
    } else if (distX < 62 && player.invincibleTimer > 0) {
      moveX = -Math.sign(dx);
    }

    if (distY > 24) {
      moveY = Math.sign(dy) * prof.yTrackSpeed;
    } else if (distX > 220) {
      moveY = this.strafeDir * 0.5;
    }

    if (this.thinkTimer > 0) {
      return { moveX, moveY, action: null, held: false };
    }
    this.thinkTimer = prof.thinkInterval;

    if (player.invincibleTimer > 0.2) {
      return { moveX: -Math.sign(dx) * 0.75, moveY: this.strafeDir * 0.7, action: null, held: false };
    }

    // Don't blow scrolls/summons/ultimates in the first few seconds on Genin/Chunin!
    const pastOpening = roundElapsed >= prof.openingGrace;

    if (pastOpening && ai.orbs >= 4 && distX < 340 && distY < 75) {
      const bonus = player.subCd > 2 ? 0.25 : 0;
      if (Math.random() < prof.ultChance * 0.35 + bonus) {
        return { moveX, moveY, action: 'ultimate', held: false };
      }
    }

    // Dedicated Subskill (E): Naruto Beast Wheel / Truth Shield; Sasuke Amenotejikara / Bansho Ten'in
    if (ai.subskillCd <= 0 && distX < 320 && Math.random() < prof.subskillChance * 0.32) {
      return { moveX, moveY, action: 'subskill', held: Math.random() < 0.45 };
    }

    // Phase 2 follow-up skills
    if (ai.skill1Phase === 1 && distX < 350 && Math.random() < 0.68) {
      return { moveX, moveY, action: 'skill1', held: false };
    }
    if (ai.skill2Phase === 1 && distX < 350 && Math.random() < 0.68) {
      return { moveX, moveY, action: 'skill2', held: false };
    }

    if (
      pastOpening &&
      ai.summonCd <= 0 &&
      ai.summonIndex < ai.summons.length &&
      distX < 280 &&
      distY < 65 &&
      Math.random() < prof.summonChance * 0.25
    ) {
      return { moveX, moveY, action: 'summon', held: false };
    }

    if (
      pastOpening &&
      ai.scrollCd <= 0 &&
      distX < 240 &&
      distY < 60 &&
      Math.random() < prof.scrollChance * 0.25
    ) {
      return { moveX, moveY, action: 'scroll', held: false };
    }

    // Mid-range initiation
    if (distX > 115 && distX < 365 && distY < 50 && Math.random() < prof.skillChance * 0.45) {
      const useHold = Math.random() < prof.holdSkillChance;
      if (ai.skill1Cd <= 0 && (Math.random() < 0.55 || ai.skill2Cd > 0)) {
        return { moveX, moveY, action: 'skill1', held: useHold };
      }
      if (ai.skill2Cd <= 0) {
        return { moveX, moveY, action: 'skill2', held: useHold };
      }
    }

    // Close range melee
    if (distX <= 122 && distY <= 44 && Math.random() < prof.aggression) {
      if (ai.skill2Cd <= 0 && Math.random() < 0.22) {
        return { moveX, moveY, action: 'skill2', held: Math.random() < prof.holdSkillChance };
      }
      return { moveX: Math.sign(dx), moveY: 0, action: 'attack', held: false };
    }

    return { moveX, moveY, action: null, held: false };
  }
}
