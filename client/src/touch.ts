// Touch controls for tablets and phones: a floating move stick on the left, drag anywhere else to look,
// and a cluster of buttons on the right. Buttons name the keyboard key they stand for (data-code), so
// main.ts runs them through the same code as the keyboard; 'Fire' stands for the left mouse button.
// The fire button also looks while held, so you can shoot and aim with one thumb.

const $ = (id: string) => document.getElementById(id) as HTMLElement;

/** Radians of turn per pixel of drag. */
const LOOK_SENS = 0.0055;
/** Pixels from the stick's centre to full speed. */
const STICK_R = 56;
/** The left part of the screen (fraction of width) where a touch grabs the move stick. */
const STICK_ZONE = 0.42;

export interface TouchHandlers {
  /** A button went down / came up: a KeyboardEvent.code, or 'Fire' / 'Cycle' / 'Pause'. */
  down(code: string): void;
  up(code: string): void;
  /** Turn the view by (dx, dy) radians. */
  look(dx: number, dy: number): void;
}

export class TouchControls {
  /** Touch has been used on this device (or it has no fine pointer): show the controls in game. */
  enabled = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
  /** Stick: strafe right (+) and forward (+), each −1..1, length ≤ 1. */
  moveX = 0;
  moveY = 0;
  /** performance.now() of the last touch: mouse events the browser makes up from a tap are ignored for a while after. */
  lastTouch = -1e9;
  private layer = $('touch');
  private stickBase = $('tstick');
  private stickKnob = $('tknob');
  private stickId = -1;
  private sx = 0;
  private sy = 0;
  /** Look drags (outside the stick, and on the fire button): pointer id → last position. */
  private lookers = new Map<number, { x: number; y: number }>();
  /** Buttons held: pointer id → code. */
  private held = new Map<number, string>();

  constructor(private h: TouchHandlers) {
    const markTouch = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      this.lastTouch = performance.now();
      if (!this.enabled) {
        this.enabled = true;
        this.sync();
      }
    };
    document.addEventListener('pointerdown', markTouch, true);
    document.addEventListener('pointerup', markTouch, true);
    // Safari: no pinch-zoom or double-tap zoom over the game.
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    document.addEventListener('dblclick', (e) => {
      if (this.enabled) e.preventDefault();
    });

    this.layer.addEventListener('pointerdown', (e) => this.onDown(e));
    this.layer.addEventListener('pointermove', (e) => this.onMove(e));
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
      this.layer.addEventListener(ev, (e) => this.onUp(e));
    this.layer.addEventListener('contextmenu', (e) => e.preventDefault());
    this.sync();
  }

  /** Show the layer (in game, on a touch device) or hide it, letting go of everything. */
  show(on: boolean): void {
    this.layer.hidden = !(on && this.enabled);
    if (this.layer.hidden) this.release();
  }

  /** Let go of the stick, look drags and every held button (paused, blurred, left the game). */
  release(): void {
    for (const code of this.held.values()) this.h.up(code);
    this.held.clear();
    this.lookers.clear();
    for (const b of this.layer.querySelectorAll('.tbtn.on')) b.classList.remove('on');
    this.endStick();
  }

  private sync(): void {
    document.body.classList.toggle('touch', this.enabled);
  }

  private onDown(e: PointerEvent): void {
    e.preventDefault();
    try {
      this.layer.setPointerCapture(e.pointerId);
    } catch {
      /* not an active pointer */
    }
    const btn = (e.target as HTMLElement).closest<HTMLElement>('.tbtn');
    if (btn) {
      const code = btn.dataset.code!;
      this.held.set(e.pointerId, code);
      btn.classList.add('on');
      if (code === 'Fire') this.lookers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.h.down(code);
      return;
    }
    if (
      this.stickId < 0 &&
      e.clientX < innerWidth * STICK_ZONE &&
      !document.body.classList.contains('riding')
    ) {
      this.stickId = e.pointerId;
      this.sx = e.clientX;
      this.sy = e.clientY;
      this.stickBase.classList.add('on');
      this.stickBase.style.left = `${this.sx}px`;
      this.stickBase.style.top = `${this.sy}px`;
      this.stickBase.style.bottom = 'auto';
      this.knob(0, 0);
      return;
    }
    this.lookers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }

  private onMove(e: PointerEvent): void {
    if (e.pointerId === this.stickId) {
      let dx = e.clientX - this.sx,
        dy = e.clientY - this.sy;
      const d = Math.hypot(dx, dy);
      if (d > STICK_R) {
        dx *= STICK_R / d;
        dy *= STICK_R / d;
      }
      this.knob(dx, dy);
      // A small dead zone, then full range.
      const m = Math.min(1, d / STICK_R),
        k = m < 0.12 ? 0 : (m - 0.12) / 0.88;
      this.moveX = d > 0 ? (dx / Math.min(d, STICK_R)) * k : 0;
      this.moveY = d > 0 ? (-dy / Math.min(d, STICK_R)) * k : 0;
      return;
    }
    const p = this.lookers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    this.h.look(dx * LOOK_SENS, dy * LOOK_SENS);
  }

  private onUp(e: PointerEvent): void {
    if (e.pointerId === this.stickId) this.endStick();
    this.lookers.delete(e.pointerId);
    const code = this.held.get(e.pointerId);
    if (code === undefined) return;
    this.held.delete(e.pointerId);
    // The same button may still be held by another finger.
    if (![...this.held.values()].includes(code)) {
      this.layer.querySelector(`.tbtn[data-code="${code}"]`)?.classList.remove('on');
      this.h.up(code);
    }
  }

  private endStick(): void {
    this.stickId = -1;
    this.moveX = this.moveY = 0;
    this.stickBase.classList.remove('on');
    this.stickBase.style.left = '';
    this.stickBase.style.top = '';
    this.stickBase.style.bottom = '';
    this.knob(0, 0);
  }

  private knob(dx: number, dy: number): void {
    this.stickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  }
}
