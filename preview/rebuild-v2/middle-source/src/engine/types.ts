export type CharacterId = 'naruto' | 'sasuke';
export type ScrollId = 'bati' | 'qixuan' | 'san' | 'leidian';
export type SummonId = 'gamakichi' | 'enma' | 'panda';
export type GameMode = 'vs_ai' | 'practice';
export type AiDifficulty = 'genin' | 'chunin' | 'anbu' | 'kage';
export type BeastStyle = 'lava' | 'magnet' | 'boil';
export type NormalRoute = 'upper' | 'middle' | 'lower';
export interface NarutoCore {
  route: NormalRoute;
  queuedRoute: NormalRoute;
  beast: 0 | 1 | 2 | 3;
  mode: 'none' | 'guard' | 'recoil' | 'dash' | 'grapple' | 'charge' | 'beast';
  charged: boolean;
  armored: boolean;
  chargeTime: number;
  ignoreRelease1: boolean;
  ignoreRelease2: boolean;
  inputVersion: number;
}

export type FighterState =
  | 'idle'
  | 'move'
  | 'attack'
  | 'skill1'
  | 'skill2'
  | 'subskill'
  | 'ultimate'
  | 'scroll'
  | 'hitstun'
  | 'launched'
  | 'knockdown'
  | 'wakeup'
  | 'dead';

export type ActionButton =
  | 'attack'
  | 'skill1'
  | 'skill2'
  | 'subskill'
  | 'ultimate'
  | 'sub'
  | 'scroll'
  | 'summon';

export interface Afterimage {
  x: number;
  y: number;
  z: number;
  facing: 1 | -1;
  alpha: number;
  color: string;
  state: FighterState;
}

export interface MeditationClone {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  timer: number;
  maxTimer: number;
  facing: 1 | -1;
}

export interface KunaiMarker {
  x: number;
  y: number;
  timer: number;
  maxTimer: number;
}

export interface MoveDefinition {
  id: string; clip: string; duration: number;
  frames: { at: number; frame: number; foot: [number,number]; hand: [number,number]; weapon?: [number,number] }[];
  hits: { at: number; damage: number; reach: number; depth: number; lift: number; reaction: 'high'|'body'|'low'|'slash'; sweep: boolean; protection: number }[];
  motion: { at: number; speed: number }[];
  cancel: { from: number; to: number; onHitOnly: boolean };
}
export interface GrabDefinition { ownerId: 'p1'|'p2'; start: number; end: number; blocksSubstitution: boolean; }
export interface CinematicDefinition { id: string; duration: number; shots: {at:number; clip:string; camera:'wide'|'close'|'impact'}[]; }

export interface Fighter {
  core?: NarutoCore;
  id: 'p1' | 'p2';
  charId: CharacterId;
  name: string;
  title: string;
  isPlayer: boolean;

  // 2.5D coordinates (X: horizontal arena, Y: depth plane, Z: vertical air height >= 0)
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  facing: 1 | -1;

  // Vitals
  hp: number;
  maxHp: number;
  displayHp: number;

  // Naruto Mobile Core Meters
  orbs: number; // 0..4
  maxOrbs: number;
  subCd: number;
  subMaxCd: number;

  // Skills & 2-stage sub-skills
  skill1Cd: number;
  skill1MaxCd: number;
  skill1Phase: number;
  skill1Window: number;

  skill2Cd: number;
  skill2MaxCd: number;
  skill2Phase: number;
  skill2Window: number;

  // Dedicated Sub-skill (E)
  subskillCd: number;
  subskillMaxCd: number;

  // Character-Specific Modern S-Tier Mechanics
  // Naruto: 6 Truth-Seeking Orbs + 3 Tailed-Beast Chakra Wheel + Forms + Meditation Clone
  truthOrbs: number; // 0..6
  truthOrbRegenTimer: number;
  beastStyle: BeastStyle;
  boilBuffTimer: number;
  kuramaFormTimer: number;
  shieldTimer: number; // Truth-Seeking Orb shield (blocks projectiles + counters!)
  meditationClone: MeditationClone | null;

  // Sasuke: Rinnegan Eye Power (0..100) + Kunai Marker + Half-Susanoo Form
  eyePower: number; // 0..100
  kunaiMarker: KunaiMarker | null;
  susanooFormTimer: number;

  // Secret Scroll
  scrollId: ScrollId;
  scrollCd: number;
  scrollMaxCd: number;

  // Summons (3 per match)
  summons: SummonId[];
  summonIndex: number;
  summonCd: number;
  summonMaxCd: number;

  // Buffs & Status
  superArmorTimer: number;
  invincibleTimer: number;
  counterTimer: number; // Sasuke Susanoo Ribcage counter + Preta Path chakra absorb!
  slowTimer: number;
  burnTimer: number;
  burnTickTimer: number;
  atkBuffTimer: number;
  subSealTimer: number; // Magnet Rasengan seals Substitution!
  paralyzeTimer: number; // Chidori Stream micro-paralyze!

  // Red / Yellow Knockdown Protection
  protection: number; // 0..100 (>=55 yellow, >=100 red)
  protectionDecayTimer: number;

  // State machine
  state: FighterState;
  stateTimer: number;
  stateDuration: number;
  animTime: number;

  // Normal 5A combo tracking
  comboStep: number; // 1..5
  comboWindow: number;
  queuedAttack: boolean;
  currentMoveId: string;
  moveHitApplied: boolean;
  moveSubFlags: Record<string, boolean>;

  // Game-feel visual polish
  comboDamage: number;
  comboStartedAt: number;
  lastComboHits: number;
  lastComboDamage: number;
  lastComboDuration: number;
  reaction: 'high'|'body'|'low'|'slash';
  turnTimer: number;
  grabbedUntil: number;
  grabbedBy: 'p1'|'p2'|null;
  grabMoveId: string;
  grabOffset: number;
  skillRootX: number;
  skillRootY: number;
  hitCount: number;
  hitCounterTimer: number;
  hitFlashTimer: number;
  hitShakeTimer: number;
  portraitShakeTimer: number;
  squashX: number;
  squashY: number;
  afterimages: Afterimage[];
}

export interface HitSpec {
  ownerId: 'p1' | 'p2';
  moveId: string;
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  damage: number;
  hitstun: number;
  knockX: number;
  knockZ: number;
  groundBounce?: boolean;
  sweepGround?: boolean;
  pullToX?: number;
  pullToY?: number;
  protectionAdd: number;
  orbGain?: number;
  breakArmor?: boolean;
  isGrab?: boolean;
  isUltimate?: boolean;
  applyBurn?: number;
  applySlow?: number;
  applySubSeal?: number;
  applyParalyze?: number;
  hitstop?: number;
  trauma?: number;
  sfx?: string;
  vfxColor?: string;
  isFinisher?: boolean;
  reaction?: 'high'|'body'|'low'|'slash';
}

export interface Projectile {
  visualWidth?: number;
  id: string;
  ownerId: 'p1' | 'p2';
  kind:
    | 'truth_rod'
    | 'lava_shuriken'
    | 'magnet_rasengan'
    | 'super_bijuu_shuriken'
    | 'bijuu_bomb'
    | 'giant_rasenshuriken'
    | 'shadow_clone_dash'
    | 'chidori_spear'
    | 'chidori_stream'
    | 'black_chidori'
    | 'susanoo_arrow'
    | 'black_flame'
    | 'chibaku_tensei'
    | 'indras_arrow'
    | 'qixuan_vortex'
    | 'lightning_bolt'
    | 'gamakichi_water'
    | 'enma_sweep'
    | 'panda_smash';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  facing: 1 | -1;
  radiusX: number;
  radiusY: number;
  radiusZ: number;
  life: number;
  maxLife: number;
  damage: number;
  hitInterval: number;
  hitTimer: number;
  hitsRemaining: number;
  knockX: number;
  knockZ: number;
  protectionAdd: number;
  orbOnHit: boolean;
  orbGranted: boolean;
  sweepGround: boolean;
  pullStrength?: number;
  applyBurn?: number;
  applySlow?: number;
  applySubSeal?: number;
  applyParalyze?: number;
  breakArmor?: boolean;
  clashPower?: number; // For Final Valley beam clashes!
  color: string;
  secondaryColor?: string;
  scale: number;
  rotation: number;
  isUltimate?: boolean;
}

export interface SubLog {
  x: number;
  y: number;
  z: number;
  vz: number;
  life: number;
  maxLife: number;
  rotation: number;
}

export interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity?: number;
  kind?: 'pixel' | 'ring' | 'slash' | 'smoke' | 'spark' | 'flame' | 'lightning' | 'core_impact' | 'core_steam' | 'core_bijuu_burst' | 'core_lava_burst';
  angle?: number;
}

export interface DamageNumber {
  x: number;
  y: number;
  z: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
  isTag?: boolean;
}

export interface CutinBanner {
  assetKey: string;
  title: string;
  subtitle: string;
  accentColor: string;
  side: 'left' | 'right';
  life: number;
  maxLife: number;
  isUltimate: boolean;
}

export interface ActiveHitboxDebug {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  color: string;
  life: number;
}

export interface PracticeSettings {
  aiMode: 'dummy' | 'fight' | 'guard';
  infiniteOrbs: boolean;
  noSkillCd: boolean;
  noSubCd: boolean;
  showHitboxes: boolean;
  speed: number;
  inspectionPaused: boolean;
  stepFrames: number;
  showInputs: boolean;
}

export interface MatchConfig {
  corePreview?: boolean;
  mode: GameMode;
  playerChar: CharacterId;
  enemyChar: CharacterId;
  playerScroll: ScrollId;
  enemyScroll: ScrollId;
  difficulty: AiDifficulty;
}

export interface BattleState {
  config: MatchConfig;
  p1: Fighter;
  p2: Fighter;
  projectiles: Projectile[];
  logs: SubLog[];
  particles: Particle[];
  damageNumbers: DamageNumber[];
  cutin: CutinBanner | null;
  debugHitboxes: ActiveHitboxDebug[];

  arenaWidth: number;
  arenaMinY: number;
  arenaMaxY: number;
  cameraX: number;
  cameraZoom: number;

  // Game-feel trauma & time-scale systems
  hitstopTimer: number;
  slowMoTimer: number;
  impactFrameTimer: number;
  impactFrameX: number;
  impactFrameY: number;
  trauma: number; // 0..1 smooth sine shake
  traumaTime: number;
  flashAlpha: number;
  flashColor: string;
  ultimateFreezeTimer: number;

  roundTimer: number;
  roundNumber: number;
  p1Wins: number;
  p2Wins: number;
  phase: 'intro' | 'fight' | 'round_over' | 'match_over';
  phaseTimer: number;
  winner: 'p1' | 'p2' | 'draw' | null;
  paused: boolean;
  timeElapsed: number;

  practice: PracticeSettings;
}

export const ARENA_WIDTH = 1280;
export const VIEW_WIDTH = 960;
export const VIEW_HEIGHT = 540;
export const ARENA_MIN_Y = 340;
export const ARENA_MAX_Y = 505;
