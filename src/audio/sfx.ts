import type { StorageLike } from "../auth/types.ts";

const MUTE_KEY = "eunioa:audio_muted:v1";

export type SfxKind =
  | "strike"
  | "crit"
  | "hurt"
  | "dash"
  | "dice"
  | "heal"
  | "levelUp"
  | "bossRoar"
  | "victory";

export class SfxPlayer {
  private ctx: AudioContext | null = null;
  private muted: boolean;
  private readonly storage: StorageLike | null;

  constructor(storage: StorageLike | null = null) {
    this.storage = storage;
    this.muted = storage?.getItem(MUTE_KEY) === "1";
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(nextMuted: boolean): void {
    this.muted = nextMuted;
    this.storage?.setItem(MUTE_KEY, nextMuted ? "1" : "0");
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === "undefined") {
      return null;
    }
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) {
      return null;
    }
    if (!this.ctx) {
      this.ctx = new Ctor();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private tone(
    ctx: AudioContext,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    durationSec: number,
    gainPeak: number,
    delaySec = 0
  ): void {
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + durationSec);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  play(kind: SfxKind): void {
    const ctx = this.ensureContext();
    if (!ctx) {
      return;
    }

    switch (kind) {
      case "strike":
        this.tone(ctx, "triangle", 220, 90, 0.11, 0.09);
        break;
      case "crit":
        this.tone(ctx, "sawtooth", 340, 680, 0.16, 0.1);
        this.tone(ctx, "sine", 680, 1020, 0.22, 0.08, 0.07);
        break;
      case "hurt":
        this.tone(ctx, "sawtooth", 150, 62, 0.16, 0.11);
        break;
      case "dash":
        this.tone(ctx, "sine", 380, 190, 0.14, 0.06);
        break;
      case "dice":
        this.tone(ctx, "triangle", 520, 660, 0.06, 0.07, 0);
        this.tone(ctx, "triangle", 640, 820, 0.07, 0.07, 0.07);
        this.tone(ctx, "sine", 880, 990, 0.18, 0.08, 0.14);
        break;
      case "heal":
        this.tone(ctx, "sine", 420, 630, 0.22, 0.07);
        this.tone(ctx, "sine", 630, 840, 0.24, 0.06, 0.09);
        break;
      case "levelUp":
        this.tone(ctx, "triangle", 440, 440, 0.12, 0.08, 0);
        this.tone(ctx, "triangle", 554, 554, 0.12, 0.08, 0.1);
        this.tone(ctx, "triangle", 659, 880, 0.28, 0.09, 0.2);
        break;
      case "bossRoar":
        this.tone(ctx, "sawtooth", 110, 46, 0.45, 0.13);
        this.tone(ctx, "square", 82, 42, 0.4, 0.07, 0.05);
        break;
      case "victory":
        this.tone(ctx, "triangle", 523, 523, 0.14, 0.08, 0);
        this.tone(ctx, "triangle", 659, 659, 0.14, 0.08, 0.12);
        this.tone(ctx, "triangle", 784, 1046, 0.35, 0.09, 0.24);
        break;
    }
  }
}
