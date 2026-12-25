export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface AmbientParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

const BIOME_PARTICLE_COLORS: Record<string, string> = {
  biome_ashen_citadel: "#c084fc",
  biome_whispering_glade: "#5eead4",
  biome_sunken_forge: "#fb923c",
  biome_fetid_mire: "#a3e635"
};

export class WorldFxState {
  floatingTexts: FloatingText[] = [];
  particles: AmbientParticle[] = [];
  shakeIntensity = 0;
  shakeTimer = 0;
  private spawnAccum = 0;
  private prngState = 0x9e3779b9;

  private nextRand(): number {
    this.prngState = (Math.imul(this.prngState ^ (this.prngState >>> 15), 2246822519) + 3266489917) >>> 0;
    return this.prngState / 0xffffffff;
  }

  addFloatingText(x: number, y: number, text: string, color: string, scale = 1): void {
    this.floatingTexts.push({
      x,
      y,
      text,
      color,
      life: 0.95,
      maxLife: 0.95,
      scale
    });
    if (this.floatingTexts.length > 24) {
      this.floatingTexts.shift();
    }
  }

  triggerShake(intensity: number, durationSec: number, reducedMotion: boolean): void {
    if (reducedMotion) {
      this.shakeIntensity = 0;
      this.shakeTimer = 0;
      return;
    }
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTimer = Math.max(this.shakeTimer, durationSec);
  }

  getShakeOffset(reducedMotion: boolean): { x: number; y: number } {
    if (reducedMotion || this.shakeTimer <= 0 || this.shakeIntensity <= 0) {
      return { x: 0, y: 0 };
    }
    return {
      x: (this.nextRand() * 2 - 1) * this.shakeIntensity,
      y: (this.nextRand() * 2 - 1) * this.shakeIntensity
    };
  }

  step(dtSec: number, anchorX: number, anchorY: number, biomeId: string, reducedMotion: boolean): void {
    const dt = Math.min(0.1, Math.max(0, dtSec));

    for (const item of this.floatingTexts) {
      item.y -= dt * 0.9;
      item.life -= dt;
    }
    this.floatingTexts = this.floatingTexts.filter((item) => item.life > 0);

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      if (this.shakeTimer === 0) {
        this.shakeIntensity = 0;
      }
    }

    if (reducedMotion) {
      this.particles = [];
      return;
    }

    this.spawnAccum += dt;
    if (this.spawnAccum >= 0.16 && this.particles.length < 28) {
      this.spawnAccum = 0;
      const color = BIOME_PARTICLE_COLORS[biomeId] ?? "#cbd5e1";
      this.particles.push({
        x: anchorX + (this.nextRand() - 0.5) * 14,
        y: anchorY + (this.nextRand() - 0.5) * 10,
        vx: (this.nextRand() - 0.5) * 0.45,
        vy: -0.25 - this.nextRand() * 0.45,
        size: 1.5 + this.nextRand() * 2,
        color,
        alpha: 0.45 + this.nextRand() * 0.35,
        life: 2.2 + this.nextRand() * 1.4,
        maxLife: 3.6
      });
    }

    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }
}
