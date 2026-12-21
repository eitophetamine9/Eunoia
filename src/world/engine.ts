import type { CampaignSlotRecord } from "../auth/types.ts";
import { getBiomeName } from "../campaign/roster.ts";
import type {
  HazardPlacement,
  PoiPlacement,
  TileKind,
  WorldChunk,
  WorldGenerator
} from "../wasm/bridge.ts";

export const CHUNK_SIZE = 16;
export const TILE_PX = 32;
export const DASH_STAMINA_COST = 22;
export const DASH_DURATION_SEC = 0.28;
export const DASH_COOLDOWN_SEC = 1.4;
export const MAX_PERSISTED_EXPLORED_TILES = 1200;

export type EventLogKind = "info" | "discovery" | "hazard" | "save";

export interface WorldEventLog {
  id: number;
  kind: EventLogKind;
  text: string;
  timestampMs: number;
}

export interface NearbyPoi {
  poi: PoiPlacement;
  worldX: number;
  worldY: number;
  distance: number;
  visited: boolean;
}

export function worldToChunk(tx: number, ty: number): {
  cx: number;
  cy: number;
  lx: number;
  ly: number;
} {
  const cx = Math.floor(tx / CHUNK_SIZE);
  const cy = Math.floor(ty / CHUNK_SIZE);
  const lx = ((tx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
  const ly = ((ty % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
  return { cx, cy, lx, ly };
}

export function computeVisibilityRadius(perception: number): number {
  return Math.max(4, Math.min(9, 4 + Math.floor(perception / 4)));
}

export function tileKey(tx: number, ty: number): string {
  return `${tx},${ty}`;
}

export function chunkKey(cx: number, cy: number): string {
  return `${cx},${cy}`;
}

export const localWorldGenerator: WorldGenerator = {
  generateChunk(seed: number, startingBiome: string, cx: number, cy: number): WorldChunk {
    const tiles: TileKind[] = new Array(CHUNK_SIZE * CHUNK_SIZE).fill("floor");
    let state = (seed ^ (cx * 374761393) ^ (cy * 668265263)) >>> 0;
    const nextInt = (max: number): number => {
      state = (Math.imul(state ^ (state >>> 15), 2246822519) + 3266489917) >>> 0;
      return state % max;
    };

    for (let y = 0; y < CHUNK_SIZE; y += 1) {
      for (let x = 0; x < CHUNK_SIZE; x += 1) {
        const idx = y * CHUNK_SIZE + x;
        if (x === 7 || x === 8 || y === 7 || y === 8) {
          tiles[idx] = "path";
        } else if (cx === 0 && cy === 0 && x >= 4 && x <= 11 && y >= 4 && y <= 11) {
          tiles[idx] = "floor";
        } else if (nextInt(100) < 14) {
          tiles[idx] = "wall";
        }
      }
    }

    const pois: PoiPlacement[] =
      cx === 0 && cy === 0
        ? [
            {
              id: "poi_0_0_campfire",
              assetId: "poi_campfire",
              kind: "campfire",
              localX: 8,
              localY: 6,
              label: "Wayfarer Campfire"
            },
            {
              id: "poi_0_0_vitality",
              assetId: "poi_shrine_vitality",
              kind: "shrine_vitality",
              localX: 5,
              localY: 9,
              label: "Shrine of Vitality"
            }
          ]
        : [
            {
              id: `poi_${cx}_${cy}_relic_chest`,
              assetId: "poi_relic_chest",
              kind: "relic_chest",
              localX: 4,
              localY: 4,
              label: "Ancient Relic Cache"
            }
          ];

    const hazards: HazardPlacement[] = [
      {
        id: `haz_${cx}_${cy}_0`,
        assetId: "hazard_spike_trap",
        localX: 12,
        localY: 4,
        label: "Ruin Spike Trap"
      }
    ];
    tiles[4 * CHUNK_SIZE + 12] = "floor";

    return {
      cx,
      cy,
      biomeId: startingBiome,
      size: CHUNK_SIZE,
      tiles,
      hazards,
      pois
    };
  }
};

export class WorldSimulation {
  readonly slot: CampaignSlotRecord;
  readonly startingBiome: string;
  private readonly generator: WorldGenerator;
  private readonly chunkCache = new Map<string, WorldChunk>();

  playerX: number;
  playerY: number;
  facingX = 0;
  facingY = 1;
  dashTimer = 0;
  dashCooldown = 0;
  hazardCooldown = 0;
  currentBiome: string;
  staminaFloat: number;
  visibleTiles = new Set<string>();
  exploredTiles = new Set<string>();
  visitedPois = new Set<string>();
  eventLog: WorldEventLog[] = [];
  dirty = false;
  private nextEventId = 1;

  constructor(slot: CampaignSlotRecord, generator: WorldGenerator) {
    this.slot = {
      ...slot,
      position: { ...slot.position },
      stats: { ...slot.stats },
      companions: [...slot.companions],
      bossesDefeated: [...slot.bossesDefeated],
      visitedPois: [...(slot.visitedPois ?? [])],
      exploredTiles: [...(slot.exploredTiles ?? [])]
    };
    this.startingBiome = slot.startingBiome ?? slot.biome;
    this.currentBiome = slot.biome;
    this.generator = generator;
    this.playerX = slot.position.x + 0.5;
    this.playerY = slot.position.y + 0.5;
    this.staminaFloat = this.slot.stats.stamina;

    for (const key of this.slot.exploredTiles ?? []) {
      this.exploredTiles.add(key);
    }
    for (const poiId of this.slot.visitedPois ?? []) {
      this.visitedPois.add(poiId);
    }

    this.ensureOriginSafePosition();
    this.updateVisibility();
    this.pushLog(
      "info",
      `Entered ${getBiomeName(this.currentBiome)} (Seed #${this.slot.seed}).`
    );
  }

  private ensureOriginSafePosition(): void {
    const tx = Math.floor(this.playerX);
    const ty = Math.floor(this.playerY);
    if (this.getTileAt(tx, ty) === "wall") {
      this.playerX = 7.5;
      this.playerY = 7.5;
    }
  }

  pushLog(kind: EventLogKind, text: string, nowMs = Date.now()): void {
    this.eventLog.unshift({
      id: this.nextEventId++,
      kind,
      text,
      timestampMs: nowMs
    });
    if (this.eventLog.length > 40) {
      this.eventLog.length = 40;
    }
  }

  getChunk(cx: number, cy: number): WorldChunk {
    const key = chunkKey(cx, cy);
    const cached = this.chunkCache.get(key);
    if (cached) {
      return cached;
    }
    const generated = this.generator.generateChunk(this.slot.seed, this.startingBiome, cx, cy);
    this.chunkCache.set(key, generated);
    return generated;
  }

  getTileAt(tx: number, ty: number): TileKind {
    const { cx, cy, lx, ly } = worldToChunk(tx, ty);
    const chunk = this.getChunk(cx, cy);
    return chunk.tiles[ly * CHUNK_SIZE + lx] ?? "floor";
  }

  isWalkable(wx: number, wy: number): boolean {
    const radius = 0.28;
    const corners = [
      [wx - radius, wy - radius],
      [wx + radius, wy - radius],
      [wx - radius, wy + radius],
      [wx + radius, wy + radius]
    ];
    return corners.every(([x, y]) => this.getTileAt(Math.floor(x), Math.floor(y)) !== "wall");
  }

  triggerDashGuard(): boolean {
    if (this.dashCooldown > 0 || this.staminaFloat < DASH_STAMINA_COST) {
      return false;
    }
    this.staminaFloat = Math.max(0, this.staminaFloat - DASH_STAMINA_COST);
    this.slot.stats.stamina = Math.floor(this.staminaFloat);
    this.dashTimer = DASH_DURATION_SEC;
    this.dashCooldown = DASH_COOLDOWN_SEC;
    this.dirty = true;
    this.pushLog("info", "Executed deliberate Dash & Guard stance.");
    return true;
  }

  step(inputX: number, inputY: number, dtSec: number): boolean {
    const dt = Math.min(0.1, Math.max(0, dtSec));
    let biomeChanged = false;

    if (this.dashTimer > 0) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
    }
    if (this.dashCooldown > 0) {
      this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    }
    if (this.hazardCooldown > 0) {
      this.hazardCooldown = Math.max(0, this.hazardCooldown - dt);
    }

    const mag = Math.hypot(inputX, inputY);
    let nx = 0;
    let ny = 0;
    if (mag > 0.05) {
      nx = inputX / Math.max(1, mag);
      ny = inputY / Math.max(1, mag);
      this.facingX = nx;
      this.facingY = ny;
    }

    const baseSpeed = 3.1 + this.slot.stats.agility * 0.07;
    const speed = this.dashTimer > 0 ? baseSpeed * 2.05 : baseSpeed;

    if (nx !== 0 || ny !== 0) {
      const nextX = this.playerX + nx * speed * dt;
      if (this.isWalkable(nextX, this.playerY)) {
        this.playerX = nextX;
        this.dirty = true;
      }
      const nextY = this.playerY + ny * speed * dt;
      if (this.isWalkable(this.playerX, nextY)) {
        this.playerY = nextY;
        this.dirty = true;
      }
      this.updateVisibility();
    }

    if (this.dashTimer <= 0 && this.staminaFloat < this.slot.stats.maxStamina) {
      const regenRate = mag > 0.05 ? 11 : 18;
      this.staminaFloat = Math.min(this.slot.stats.maxStamina, this.staminaFloat + regenRate * dt);
      this.slot.stats.stamina = Math.floor(this.staminaFloat);
    }

    const tx = Math.floor(this.playerX);
    const ty = Math.floor(this.playerY);
    const { cx, cy, lx, ly } = worldToChunk(tx, ty);
    const chunk = this.getChunk(cx, cy);

    if (chunk.biomeId !== this.currentBiome) {
      this.currentBiome = chunk.biomeId;
      this.slot.biome = chunk.biomeId;
      this.dirty = true;
      biomeChanged = true;
      this.pushLog("discovery", `Crossed into ${getBiomeName(chunk.biomeId)}.`);
    }

    if (this.hazardCooldown <= 0 && this.dashTimer <= 0) {
      const steppedHazard = chunk.hazards.find((h) => h.localX === lx && h.localY === ly);
      if (steppedHazard) {
        const resistFactor = Math.max(0.25, 1 - this.slot.stats.hazardResist / 100);
        const dmg = Math.max(1, Math.round(10 * resistFactor));
        this.slot.stats.hp = Math.max(1, this.slot.stats.hp - dmg);
        this.hazardCooldown = 1.1;
        this.dirty = true;
        this.pushLog(
          "hazard",
          `${steppedHazard.label} dealt ${dmg} damage (${this.slot.stats.hazardResist}% hazard resist).`
        );
      }
    }

    return biomeChanged;
  }

  updateVisibility(): void {
    const radius = computeVisibilityRadius(this.slot.stats.perception);
    const centerX = Math.floor(this.playerX);
    const centerY = Math.floor(this.playerY);
    this.visibleTiles.clear();

    const rSq = radius * radius;
    for (let dy = -radius; dy <= radius; dy += 1) {
      for (let dx = -radius; dx <= radius; dx += 1) {
        if (dx * dx + dy * dy <= rSq) {
          const key = tileKey(centerX + dx, centerY + dy);
          this.visibleTiles.add(key);
          this.exploredTiles.add(key);
        }
      }
    }
  }

  findNearestPoi(maxDistance = 1.85): NearbyPoi | null {
    const center = worldToChunk(Math.floor(this.playerX), Math.floor(this.playerY));
    let best: NearbyPoi | null = null;

    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        const chunk = this.getChunk(center.cx + dx, center.cy + dy);
        for (const poi of chunk.pois) {
          const worldX = chunk.cx * CHUNK_SIZE + poi.localX + 0.5;
          const worldY = chunk.cy * CHUNK_SIZE + poi.localY + 0.5;
          const distance = Math.hypot(worldX - this.playerX, worldY - this.playerY);
          if (distance <= maxDistance && (!best || distance < best.distance)) {
            best = {
              poi,
              worldX,
              worldY,
              distance,
              visited: this.visitedPois.has(poi.id)
            };
          }
        }
      }
    }
    return best;
  }

  interactNearestPoi(): { interacted: boolean; shouldSave: boolean; message: string } {
    const nearby = this.findNearestPoi();
    if (!nearby) {
      return { interacted: false, shouldSave: false, message: "No nearby landmark to interact with." };
    }

    const { poi, visited } = nearby;
    if (poi.kind === "campfire") {
      this.slot.stats.hp = this.slot.stats.maxHp;
      this.staminaFloat = this.slot.stats.maxStamina;
      this.slot.stats.stamina = this.slot.stats.maxStamina;
      this.dirty = true;
      const msg = "Rested at Wayfarer Campfire: HP & Stamina restored and campaign saved.";
      this.pushLog("save", msg);
      return { interacted: true, shouldSave: true, message: msg };
    }

    if (poi.kind === "boss_gate") {
      const msg = `${poi.label} hums with dark power. Boss encounters unlock in S6.`;
      this.pushLog("discovery", msg);
      return { interacted: true, shouldSave: false, message: msg };
    }

    if (visited) {
      const msg = `${poi.label} has already been claimed.`;
      this.pushLog("info", msg);
      return { interacted: false, shouldSave: false, message: msg };
    }

    this.visitedPois.add(poi.id);
    this.dirty = true;

    if (poi.kind === "shrine_vitality") {
      const healed = Math.min(40, this.slot.stats.maxHp - this.slot.stats.hp);
      this.slot.stats.hp += healed;
      const msg = `Shrine of Vitality blessed you (+${healed} HP).`;
      this.pushLog("discovery", msg);
      return { interacted: true, shouldSave: true, message: msg };
    }

    if (poi.kind === "relic_chest") {
      this.slot.exp += 35;
      const msg = "Opened Ancient Relic Cache (+35 EXP).";
      this.pushLog("discovery", msg);
      return { interacted: true, shouldSave: true, message: msg };
    }

    const msg = `Attuned ${poi.label}. High-impact D&D dice triggers activate in S5.`;
    this.pushLog("discovery", msg);
    return { interacted: true, shouldSave: true, message: msg };
  }

  snapshotSlot(): CampaignSlotRecord {
    const exploredArray = Array.from(this.exploredTiles);
    const trimmedExplored =
      exploredArray.length > MAX_PERSISTED_EXPLORED_TILES
        ? exploredArray.slice(exploredArray.length - MAX_PERSISTED_EXPLORED_TILES)
        : exploredArray;

    return {
      ...this.slot,
      startingBiome: this.startingBiome,
      biome: this.currentBiome,
      position: {
        x: Math.floor(this.playerX),
        y: Math.floor(this.playerY)
      },
      stats: {
        ...this.slot.stats,
        stamina: Math.floor(this.staminaFloat)
      },
      visitedPois: Array.from(this.visitedPois),
      exploredTiles: trimmedExplored
    };
  }
}
