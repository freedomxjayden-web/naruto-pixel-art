import { ActionButton } from './types';

export interface ConsumedAction {
  action: ActionButton;
  held: boolean;
  variant?: 'tap' | 'hold' | 'slide' | 'combo';
}

const KEY_TO_ACTION: Record<string, ActionButton> = {
  KeyJ: 'attack',
  KeyK: 'skill1',
  KeyL: 'skill2',
  KeyE: 'subskill',
  KeyI: 'ultimate',
  KeyU: 'sub',
  KeyO: 'scroll',
  KeyH: 'summon',
};

const HOLDABLE_ACTIONS = new Set<ActionButton>(['skill1', 'skill2']);
export const HOLD_THRESHOLD = 0.3; // release to cast

export class InputManager {
  public resetVersion = 0;
  private keys = new Set<string>();
  private buffers: Record<ActionButton, { timer: number; held: boolean; variant?: ConsumedAction['variant'] }> = {
    attack: { timer: 0, held: false },
    skill1: { timer: 0, held: false },
    skill2: { timer: 0, held: false },
    subskill: { timer: 0, held: false },
    ultimate: { timer: 0, held: false },
    sub: { timer: 0, held: false },
    scroll: { timer: 0, held: false },
    summon: { timer: 0, held: false },
  };

  private pressedAt = new Map<ActionButton, number>();
  public lastConsumed: ConsumedAction | null = null;
  private heldActions = new Set<ActionButton>();
  private holdTimers: Record<ActionButton, number> = {
    attack: 0,
    skill1: 0,
    skill2: 0,
    subskill: 0,
    ultimate: 0,
    sub: 0,
    scroll: 0,
    summon: 0,
  };
  private holdTriggered = new Set<ActionButton>();

  public joyX = 0;
  public joyY = 0;
  public onPauseToggle: (() => void) | null = null;
  public onAnyInput: (() => void) | null = null;

  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundBlur: () => void;

  constructor() {
    this.boundKeyDown = (e) => this.handleKeyDown(e);
    this.boundKeyUp = (e) => this.handleKeyUp(e);
    this.boundBlur = () => this.reset();
    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('blur', this.boundBlur);
  }

  private handleKeyDown(e: KeyboardEvent) {
    if(e.target instanceof HTMLElement && e.target.closest('input,select,textarea,[contenteditable=true]'))return;
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (!e.repeat && this.onPauseToggle) this.onPauseToggle();
      return;
    }

    if (
      ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(
        e.code
      )
    ) {
      e.preventDefault();
    }

    this.keys.add(e.code);
    this.onAnyInput?.();

    const action = KEY_TO_ACTION[e.code];
    if (action && !e.repeat) {
      this.beginPress(action, e.timeStamp / 1000);
    }
  }

  private handleKeyUp(e: KeyboardEvent) {
    this.keys.delete(e.code);
    const action = KEY_TO_ACTION[e.code];
    if (action) {
      this.endPress(action, e.timeStamp / 1000);
    }
  }

  public beginPress(action: ActionButton, eventTime?: number) {
    if(this.heldActions.has(action))return;
    if (action === 'attack') {
      const origin = (['skill1', 'skill2'] as const).find(a => this.heldActions.has(a));
      if (origin) { this.finishGesture(origin, 'attack', eventTime); return; }
    }
    if (action === 'skill1' || action === 'skill2') {
      const other = action === 'skill1' ? 'skill2' : 'skill1';
      const elapsed = eventTime !== undefined && this.pressedAt.has(other) ? eventTime-this.pressedAt.get(other)! : this.holdTimers[other];
      if (this.heldActions.has(other) && elapsed <= .12+1e-9) {
        this.cancelPress(other); this.triggerVariant('skill1', 'combo'); return;
      }
    }
    this.onAnyInput?.();
    this.heldActions.add(action);
    if(eventTime!==undefined)this.pressedAt.set(action,eventTime);
    this.holdTimers[action] = 0;
    this.holdTriggered.delete(action);

    if (!HOLDABLE_ACTIONS.has(action)) {
      this.buffers[action] = { timer: 0.18, held: false };
    }
  }

  public endPress(action: ActionButton, eventTime?: number) {
    if (!this.heldActions.has(action)) return;
    this.heldActions.delete(action);

    if(eventTime!==undefined && this.pressedAt.has(action)) this.holdTimers[action]=eventTime-this.pressedAt.get(action)!;
    this.pressedAt.delete(action);
    if (HOLDABLE_ACTIONS.has(action)) {
      // Released before hold threshold -> crisp Tap action!
      this.buffers[action] = { timer: 0.18, held: this.holdTimers[action]+1e-9 >= HOLD_THRESHOLD, variant: this.holdTimers[action]+1e-9 >= HOLD_THRESHOLD ? 'hold' : 'tap' };
    }
    this.holdTimers[action] = 0;
    this.holdTriggered.delete(action);
  }

  public cancelPress(action: ActionButton) {
    this.pressedAt.delete(action);
    this.heldActions.delete(action); this.holdTriggered.delete(action);
    this.holdTimers[action] = 0; this.buffers[action] = { timer: 0, held: false };
  }
  private triggerVariant(action: ActionButton, variant: ConsumedAction['variant']) {
    this.buffers[action] = { timer: .2, held: variant === 'hold', variant };
  }
  public finishGesture(origin: ActionButton, target: ActionButton | null, eventTime?: number) {
    if (!this.heldActions.has(origin)) return;
    if ((origin === 'skill1' || origin === 'skill2') && target === 'attack') {
      this.cancelPress(origin); this.triggerVariant(origin, 'slide');
    } else if ((origin === 'skill1' || origin === 'skill2') &&
      (target === 'skill1' || target === 'skill2') && target !== origin) {
      this.cancelPress(origin); this.cancelPress(target); this.triggerVariant('skill1', 'combo');
    } else if (target === origin) this.endPress(origin,eventTime);
    else this.cancelPress(origin);
  }

  public triggerAction(action: ActionButton, held = false, variant?: ConsumedAction['variant']) {
    this.onAnyInput?.();
    this.buffers[action] = { timer: 0.18, held, variant };
  }

  public setJoystick(x: number, y: number) {
    this.joyX = Math.max(-1, Math.min(1, x));
    this.joyY = Math.max(-1, Math.min(1, y));
  }

  public consumeAction(action: ActionButton): ConsumedAction | null {
    if (this.buffers[action].timer > 0) {
      const { held, variant } = this.buffers[action];
      this.buffers[action].timer = 0;
      this.buffers[action].held = false;
      this.lastConsumed = { action, held, variant };
      return this.lastConsumed;
    }
    return null;
  }

  public isAttackHeld(): boolean {
    return this.heldActions.has('attack');
  }

  public isActionPressed(action: ActionButton): boolean {
    return this.heldActions.has(action);
  }

  public getHeldSeconds(action: ActionButton): number {
    if(!this.heldActions.has(action))return 0;
    const started=this.pressedAt.get(action);
    return started===undefined?this.holdTimers[action]:Math.max(this.holdTimers[action],performance.now()/1000-started);
  }

  /** 0..1 charge ring progress for holdable buttons (K, L, E) */
  public getHoldProgress(action: ActionButton): number {
    if (!this.heldActions.has(action) || !HOLDABLE_ACTIONS.has(action)) return 0;
    const elapsed=this.pressedAt.has(action)?Math.max(this.holdTimers[action],performance.now()/1000-this.pressedAt.get(action)!):this.holdTimers[action];
    return Math.min(1, elapsed / HOLD_THRESHOLD);
  }

  public tick(dt: number) {
    (Object.keys(this.buffers) as ActionButton[]).forEach((key) => {
      if (this.buffers[key].timer > 0) {
        this.buffers[key].timer = Math.max(0, this.buffers[key].timer - dt);
      }
      if (this.heldActions.has(key) && HOLDABLE_ACTIONS.has(key) && !this.holdTriggered.has(key)) {
        this.holdTimers[key] += dt;
        if (this.holdTimers[key] >= HOLD_THRESHOLD) {
          this.holdTriggered.add(key);
          // Charge complete; casting waits for release.
        }
      }
    });
  }

  public getMoveVector(): { x: number; y: number } {
    let x = this.joyX;
    let y = this.joyY;

    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;

    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  public reset() {
    this.resetVersion++;
    this.keys.clear();
    this.pressedAt.clear();
    this.lastConsumed=null;
    this.heldActions.clear();
    this.holdTriggered.clear();
    this.joyX = 0;
    this.joyY = 0;
    (Object.keys(this.buffers) as ActionButton[]).forEach((k) => {
      this.buffers[k] = { timer: 0, held: false };
      this.holdTimers[k] = 0;
    });
  }

  public destroy() {
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('blur', this.boundBlur);
  }
}
