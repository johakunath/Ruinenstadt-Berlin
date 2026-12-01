// M11d landmark reveal (Johannes 2026-11-17): the game pauses, the camera shows the landmark and waits
// for a tap, click, key or pad button; then it zooms back in and the game goes on. Presses from before
// the view held (an attack mid-fight) do not count.
import type { Input } from '../input/input';
import type { GameRenderer } from '../render/renderer';

export class RevealPause {
  private readonly hint = document.getElementById('reveal-hint')!;
  private tap = false;
  private held = 0;

  /** Registers the capture listeners for taps and keys (main.ts constructs it where they were registered before). */
  constructor(private readonly input: Input, private readonly renderer: () => GameRenderer | null, private readonly playing: () => boolean) {
    for (const ev of ['pointerdown', 'keydown'] as const) addEventListener(ev, () => { this.tap = true; }, { capture: true });
  }

  step(dt: number): void {
    const { input } = this;
    const r = this.renderer()?.reveal;
    const holding = !!r?.holding && this.playing();
    this.held = holding ? this.held + dt : 0;
    if (this.held > 0 && this.held <= dt) { this.tap = false; input.clear(); }
    this.hint.hidden = !holding;
    if (!holding) return;
    document.getElementById('reveal-name')!.textContent = r!.name;
    const pad = ['attack', 'dodge', 'power', 'ultimate', 'verband', 'molotow'].some((a) => input.buffer.has(a as Parameters<typeof input.buffer.has>[0]));
    if (this.held > 0.35 && (this.tap || pad)) {
      r!.release();
      this.hint.hidden = true;
      input.clear();
    }
    this.tap = false;
  }
}
