import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SfxPlayer } from "../audio/sfx.ts";
import type { StorageLike } from "../auth/types.ts";
import { WorldFxState } from "./fx.ts";

class MemoryStorage implements StorageLike {
  private readonly map = new Map<string, string>();

  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }

  removeItem(key: string): void {
    this.map.delete(key);
  }
}

describe("WorldFxState and SfxPlayer", () => {
  it("advances floating combat text, spawns biome particles, and respects reduced-motion", () => {
    const fx = new WorldFxState();
    fx.addFloatingText(7, 7, "-24", "#fde047", 1.2);
    fx.triggerShake(6, 0.2, false);
    assert.equal(fx.floatingTexts.length, 1);
    assert.ok(fx.shakeTimer > 0);

    fx.step(0.1, 7, 7, "biome_sunken_forge", false);
    fx.step(0.1, 7, 7, "biome_sunken_forge", false);
    assert.ok(fx.floatingTexts[0].y < 7);
    assert.ok(fx.particles.length >= 1);

    fx.triggerShake(8, 0.3, true);
    assert.deepEqual(fx.getShakeOffset(true), { x: 0, y: 0 });
    fx.step(0.1, 7, 7, "biome_sunken_forge", true);
    assert.equal(fx.particles.length, 0);
  });

  it("persists audio mute toggle cleanly in storage", () => {
    const storage = new MemoryStorage();
    const sfx = new SfxPlayer(storage);
    assert.equal(sfx.isMuted(), false);
    assert.equal(sfx.toggleMute(), true);
    assert.equal(new SfxPlayer(storage).isMuted(), true);
    sfx.play("crit");
  });
});
