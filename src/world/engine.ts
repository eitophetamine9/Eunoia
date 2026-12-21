import type { CampaignSlotRecord, CompanionRecord } from "../auth/types.ts";
import { getBiomeName, STARTER_CLASSES } from "../campaign/roster.ts";
import type {
  CombatOracle,
  DiceRollOutcome,
  DiceTriggerKind,
  HazardPlacement,
  PoiPlacement,
  TileKind,
  WorldChunk,
  WorldGenerator
} from "../wasm/bridge.ts";
import {
  calculateDeterministicDamage,
  expForNextLevel,
  localCombatOracle
} from "./combatOracle.ts";

export const CHUNK_SIZE = 16;
export const TILE_PX = 32;
export const DASH_STAMINA_COST = 22;
export const DASH_DURATION_SEC = 0.28;
export const DASH_COOLDOWN_SEC = 1.4;
export const BASIC_STRIKE_STAMINA = 10;
export const BASIC_STRIKE_COOLDOWN = 0.65;
export const PRIMARY_SKILL_STAMINA = 18;
export const PRIMARY_SKILL_COOLDOWN = 3.2;
export const TACTICAL_SKILL_STAMINA = 14;
export const TACTICAL_SKILL_COOLDOWN = 4.5;
export const MAX_COMPANIONS = 2;
export const MAX_PERSISTED_EXPLORED_TILES = 1200;

export type EventLogKind = "info" | "discovery" | "hazard" | "save" | "combat" | "dice";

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

export interface EnemyEntity {
  id: string;
  chunkKey: string;
  assetId: string;
  label: string;
  x: number;
  y: number;
  facingX: number;
  facingY: number;
  hp: number;
  maxHp: number;
  attack: number;
  armor: number;
  speed: number;
  aggroRange: number;
  expReward: number;
  isElite: boolean;
  aggroed: boolean;
  windupTimer: number;
  attackCooldown: number;
  exposedTimer: number;
  hitFlashTimer: number;
}

export interface WanderingCompanionEntity {
  id: string;
  chunkKey: string;
  companionId: string;
  name: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  attack: number;
  negotiated: boolean;
}

export interface ActiveCompanionRuntime {
  record: CompanionRecord;
  x: number;
  y: number;
  attackCooldown: number;
}

export interface StrikeFeedback {
  x: number;
  y: number;
  radius: number;
  timer: number;
  isCrit: boolean;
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

function biomeCompanionTemplate(biomeId: string): {
  companionId: string;
  name: string;
  maxHp: number;
  attack: number;
} {
  switch (biomeId) {
    case "biome_whispering_glade":
      return { companionId: "companion_moon_hound", name: "Moonlit Hound", maxHp: 75, attack: 14 };
    case "biome_sunken_forge":
      return {
        companionId: "companion_runesmith_apprentice",
        name: "Runesmith Apprentice",
        maxHp: 95,
        attack: 12
      };
    case "biome_fetid_mire":
      return { companionId: "companion_bog_wisp", name: "Bog Wisp", maxHp: 68, attack: 15 };
    default:
      return {
        companionId: "companion_oathbound_knight",
        name: "Oathbound Knight",
        maxHp: 90,
        attack: 13
      };
  }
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
            },
            {
              id: "poi_0_0_fate",
              assetId: "poi_shrine_fate",
              kind: "shrine_fate",
              localX: 11,
              localY: 6,
              label: "Shrine of Fate"
            },
            {
              id: "poi_0_0_relic",
              assetId: "poi_relic_chest",
              kind: "relic_chest",
              localX: 5,
              localY: 5,
              label: "Ancient Relic Cache"
            }
          ]
        : [
            {
              id: `poi_${cx}_${cy}_cursed_altar`,
              assetId: "poi_cursed_altar",
              kind: "cursed_altar",
              localX: 4,
              localY: 4,
              label: "Cursed Bargain Altar"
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
  readonly primarySkillId: string;
  readonly tacticalSkillId: string;
  private readonly generator: WorldGenerator;
  private readonly combatOracle: CombatOracle;
  private readonly chunkCache = new Map<string, WorldChunk>();
  private readonly spawnedChunks = new Set<string>();

  playerX: number;
  playerY: number;
  facingX = 0;
  facingY = 1;
  dashTimer = 0;
  dashCooldown = 0;
  strikeCooldown = 0;
  primaryCooldown = 0;
  tacticalCooldown = 0;
  guardBuffTimer = 0;
  invulnerableTimer = 0;
  hazardCooldown = 0;
  lastStandUsed = false;
  currentBiome: string;
  staminaFloat: number;
  visibleTiles = new Set<string>();
  exploredTiles = new Set<string>();
  visitedPois = new Set<string>();
  suppressedHazards = new Set<string>();
  enemies: EnemyEntity[] = [];
  wanderingCompanions: WanderingCompanionEntity[] = [];
  activeCompanions: ActiveCompanionRuntime[] = [];
  strikeFeedbacks: StrikeFeedback[] = [];
  lastDiceRoll: { outcome: DiceRollOutcome; triggeredAtMs: number } | null = null;
  eventLog: WorldEventLog[] = [];
  dirty = false;
  private nextEventId = 1;
  private diceCounter = 1;

  constructor(
    slot: CampaignSlotRecord,
    generator: WorldGenerator,
    combatOracle: CombatOracle = localCombatOracle
  ) {
    this.slot = {
      ...slot,
      position: { ...slot.position },
      stats: { ...slot.stats },
      companions: slot.companions.map((c) => ({ ...c })),
      bossesDefeated: [...slot.bossesDefeated],
      visitedPois: [...(slot.visitedPois ?? [])],
      exploredTiles: [...(slot.exploredTiles ?? [])]
    };
    this.startingBiome = slot.startingBiome ?? slot.biome;
    this.currentBiome = slot.biome;
    this.generator = generator;
    this.combatOracle = combatOracle;

    const starter = STARTER_CLASSES.find((c) => c.id === slot.classId);
    this.primarySkillId =
      slot.customClass?.primarySkill ?? starter?.primarySkill ?? "stagger_cleave";
    this.tacticalSkillId =
      slot.customClass?.tacticalSkill ?? starter?.tacticalSkill ?? "shield_guard";

    this.playerX = slot.position.x + 0.5;
    this.playerY = slot.position.y + 0.5;
    this.staminaFloat = this.slot.stats.stamina;

    for (const key of this.slot.exploredTiles ?? []) {
      this.exploredTiles.add(key);
    }
    for (const poiId of this.slot.visitedPois ?? []) {
      this.visitedPois.add(poiId);
    }

    this.activeCompanions = this.slot.companions.map((record, i) => ({
      record,
      x: this.playerX - 0.8 - i * 0.5,
      y: this.playerY + 0.6,
      attackCooldown: 0
    }));

    this.ensureOriginSafePosition();
    this.updateVisibility();
    this.ensureSurroundingSpawns();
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
    if (this.eventLog.length > 50) {
      this.eventLog.length = 50;
    }
  }

  private nextDiceSeed(tag: number): number {
    this.diceCounter += 1;
    return (
      (this.slot.seed ^
        Math.imul(this.diceCounter, 2654435761) ^
        Math.imul(tag, 2246822519) ^
        Math.floor(this.playerX * 31 + this.playerY * 97)) >>>
      0
    );
  }

  private recordDiceRoll(
    trigger: DiceTriggerKind,
    modifier: number,
    dc: number,
    seedOverride?: number
  ): DiceRollOutcome {
    const outcome = this.combatOracle.rollDiceTrigger({
      trigger,
      seed: seedOverride ?? this.nextDiceSeed(trigger.length * 131),
      modifier,
      dc
    });
    this.lastDiceRoll = { outcome, triggeredAtMs: Date.now() };
    this.pushLog("dice", outcome.summary);
    return outcome;
  }

  getChunk(cx: number, cy: number): WorldChunk {
    const key = chunkKey(cx, cy);
    const cached = this.chunkCache.get(key);
    if (cached) {
      return cached;
    }
    const generated = this.generator.generateChunk(this.slot.seed, this.startingBiome, cx, cy);
    this.chunkCache.set(key, generated);
    this.populateChunkEntities(generated);
    return generated;
  }

  private populateChunkEntities(chunk: WorldChunk): void {
    const key = chunkKey(chunk.cx, chunk.cy);
    if (this.spawnedChunks.has(key)) {
      return;
    }
    this.spawnedChunks.add(key);

    const isOrigin = chunk.cx === 0 && chunk.cy === 0;
    const candidateOffsets: [number, number][] = isOrigin
      ? [[13, 8]]
      : [
          [4, 11],
          [11, 11],
          [11, 4]
        ];

    candidateOffsets.forEach(([lx, ly], idx) => {
      if (chunk.tiles[ly * CHUNK_SIZE + lx] === "wall") {
        return;
      }
      const spec = this.combatOracle.generateEnemy(
        (this.slot.seed ^ Math.imul(chunk.cx + 17, 73856093) ^ Math.imul(chunk.cy + 31, 19349663)) >>>
          0,
        chunk.biomeId,
        this.slot.difficulty,
        this.slot.level,
        idx
      );
      this.enemies.push({
        id: `enemy_${chunk.cx}_${chunk.cy}_${idx}`,
        chunkKey: key,
        assetId: spec.assetId,
        label: spec.label,
        x: chunk.cx * CHUNK_SIZE + lx + 0.5,
        y: chunk.cy * CHUNK_SIZE + ly + 0.5,
        facingX: -1,
        facingY: 0,
        hp: spec.maxHp,
        maxHp: spec.maxHp,
        attack: spec.attack,
        armor: spec.armor,
        speed: spec.speedTenths / 10,
        aggroRange: spec.aggroRangeTenths / 10,
        expReward: spec.expReward,
        isElite: spec.isElite,
        aggroed: false,
        windupTimer: 0,
        attackCooldown: 0,
        exposedTimer: 0,
        hitFlashTimer: 0
      });
    });

    const spawnCompanion = isOrigin || ((chunk.cx + chunk.cy) & 1) === 0;
    if (spawnCompanion) {
      const compId = `wand_${chunk.cx}_${chunk.cy}`;
      if (!this.visitedPois.has(compId)) {
        const template = biomeCompanionTemplate(chunk.biomeId);
        const alreadyBound = this.slot.companions.some(
          (c) => c.companionId === template.companionId
        );
        if (!alreadyBound) {
          const cxLocal = isOrigin ? 10 : 6;
          const cyLocal = isOrigin ? 9 : 6;
          if (chunk.tiles[cyLocal * CHUNK_SIZE + cxLocal] !== "wall") {
            this.wanderingCompanions.push({
              id: compId,
              chunkKey: key,
              companionId: template.companionId,
              name: template.name,
              x: chunk.cx * CHUNK_SIZE + cxLocal + 0.5,
              y: chunk.cy * CHUNK_SIZE + cyLocal + 0.5,
              hp: template.maxHp,
              maxHp: template.maxHp,
              attack: template.attack,
              negotiated: false
            });
          }
        }
      }
    }
  }

  private ensureSurroundingSpawns(): void {
    const center = worldToChunk(Math.floor(this.playerX), Math.floor(this.playerY));
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        this.getChunk(center.cx + dx, center.cy + dy);
      }
    }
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

  isGuarding(): boolean {
    return this.dashTimer > 0 || this.guardBuffTimer > 0;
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

  private awardExp(amount: number): void {
    this.slot.exp += amount;
    this.dirty = true;
    while (this.slot.exp >= expForNextLevel(this.slot.level)) {
      this.slot.exp -= expForNextLevel(this.slot.level);
      this.slot.level += 1;
      this.slot.stats.maxHp += 10;
      this.slot.stats.hp = Math.min(this.slot.stats.maxHp, this.slot.stats.hp + 20);
      this.slot.stats.maxStamina += 5;
      this.slot.stats.stamina = this.slot.stats.maxStamina;
      this.staminaFloat = this.slot.stats.maxStamina;
      this.slot.stats.attack += 2;
      this.slot.stats.armor += 1;
      this.pushLog(
        "discovery",
        `Level Up! Reached Level ${this.slot.level} (+10 Max HP, +5 Stamina, +2 Attack, +1 Armor).`
      );
    }
  }

  private isFlanking(enemy: EnemyEntity): boolean {
    const toPlayerX = this.playerX - enemy.x;
    const toPlayerY = this.playerY - enemy.y;
    const len = Math.hypot(toPlayerX, toPlayerY);
    if (len < 0.001) {
      return false;
    }
    const dot = (toPlayerX / len) * enemy.facingX + (toPlayerY / len) * enemy.facingY;
    return dot < -0.25;
  }

  private damageEnemy(
    enemy: EnemyEntity,
    baseAttack: number,
    armorPierce: number,
    canTrueCrit: boolean,
    seedOverride?: number
  ): { damage: number; defeated: boolean; trueCrit: DiceRollOutcome | null } {
    let damage = calculateDeterministicDamage(baseAttack, enemy.armor, armorPierce, false);
    let trueCrit: DiceRollOutcome | null = null;

    const critEligible =
      canTrueCrit &&
      this.slot.stats.critSetup >= 8 &&
      (enemy.exposedTimer > 0 || this.isFlanking(enemy));

    if (critEligible) {
      const mod = Math.floor(this.slot.stats.critSetup / 4);
      trueCrit = this.recordDiceRoll("true_crit", mod, 10, seedOverride);
      damage = Math.max(2, Math.round((damage * trueCrit.multiplierPct) / 100));
      if (trueCrit.effectCode === "sunder_stagger") {
        enemy.armor = Math.max(0, enemy.armor - 2);
        enemy.windupTimer = 0;
      } else if (trueCrit.effectCode === "stamina_surge") {
        this.staminaFloat = Math.min(this.slot.stats.maxStamina, this.staminaFloat + 12);
        this.slot.stats.stamina = Math.floor(this.staminaFloat);
      }
      enemy.exposedTimer = 0;
    }

    enemy.hp = Math.max(0, enemy.hp - damage);
    enemy.hitFlashTimer = 0.2;
    enemy.aggroed = true;
    this.dirty = true;

    if (enemy.hp <= 0) {
      this.enemies = this.enemies.filter((e) => e.id !== enemy.id);
      this.pushLog("combat", `Defeated ${enemy.label} (+${enemy.expReward} EXP).`);
      this.awardExp(enemy.expReward);
      return { damage, defeated: true, trueCrit };
    }

    this.pushLog(
      "combat",
      `Struck ${enemy.label} for ${damage} dmg (${enemy.hp}/${enemy.maxHp} HP).`
    );
    return { damage, defeated: false, trueCrit };
  }

  performBasicStrike(seedOverride?: number): {
    hit: boolean;
    damage: number;
    trueCrit: DiceRollOutcome | null;
  } {
    if (this.strikeCooldown > 0 || this.staminaFloat < BASIC_STRIKE_STAMINA) {
      return { hit: false, damage: 0, trueCrit: null };
    }
    this.staminaFloat = Math.max(0, this.staminaFloat - BASIC_STRIKE_STAMINA);
    this.slot.stats.stamina = Math.floor(this.staminaFloat);
    this.strikeCooldown = BASIC_STRIKE_COOLDOWN;

    const strikeX = this.playerX + this.facingX * 0.9;
    const strikeY = this.playerY + this.facingY * 0.9;
    let target: EnemyEntity | null = null;
    let bestDist = 2.0;

    for (const enemy of this.enemies) {
      const dist = Math.hypot(enemy.x - this.playerX, enemy.y - this.playerY);
      if (dist <= bestDist) {
        const dx = enemy.x - this.playerX;
        const dy = enemy.y - this.playerY;
        const dot = dist > 0.01 ? (dx / dist) * this.facingX + (dy / dist) * this.facingY : 1;
        if (dist <= 1.1 || dot >= 0.1) {
          bestDist = dist;
          target = enemy;
        }
      }
    }

    if (!target) {
      this.strikeFeedbacks.push({ x: strikeX, y: strikeY, radius: 0.75, timer: 0.2, isCrit: false });
      return { hit: false, damage: 0, trueCrit: null };
    }

    const res = this.damageEnemy(target, this.slot.stats.attack, 0, true, seedOverride);
    this.strikeFeedbacks.push({
      x: target.x,
      y: target.y,
      radius: res.trueCrit ? 1.05 : 0.8,
      timer: 0.28,
      isCrit: res.trueCrit !== null
    });
    return { hit: true, damage: res.damage, trueCrit: res.trueCrit };
  }

  performPrimarySkill(seedOverride?: number): {
    hit: boolean;
    damage: number;
    trueCrit: DiceRollOutcome | null;
  } {
    if (this.primaryCooldown > 0 || this.staminaFloat < PRIMARY_SKILL_STAMINA) {
      return { hit: false, damage: 0, trueCrit: null };
    }
    this.staminaFloat = Math.max(0, this.staminaFloat - PRIMARY_SKILL_STAMINA);
    this.slot.stats.stamina = Math.floor(this.staminaFloat);
    this.primaryCooldown = PRIMARY_SKILL_COOLDOWN;

    const isRanged = this.primarySkillId === "piercing_shot" || this.primarySkillId === "void_lance";
    const maxRange = isRanged ? 4.6 : 2.3;
    const armorPierce = this.primarySkillId === "piercing_shot" ? 6 : 2;
    const bonusAttack = Math.round(this.slot.stats.attack * 1.35);

    let target: EnemyEntity | null = null;
    let bestDist = maxRange;
    for (const enemy of this.enemies) {
      const dist = Math.hypot(enemy.x - this.playerX, enemy.y - this.playerY);
      if (dist <= bestDist) {
        bestDist = dist;
        target = enemy;
      }
    }

    if (!target) {
      this.pushLog("info", `Used ${this.primarySkillId.replaceAll("_", " ")} (no enemy in range).`);
      return { hit: false, damage: 0, trueCrit: null };
    }

    target.windupTimer = 0;
    const res = this.damageEnemy(target, bonusAttack, armorPierce, true, seedOverride);
    if (!res.defeated) {
      target.exposedTimer = Math.max(target.exposedTimer, 4.5);
    }
    this.strikeFeedbacks.push({
      x: target.x,
      y: target.y,
      radius: 1.15,
      timer: 0.34,
      isCrit: res.trueCrit !== null
    });
    return { hit: true, damage: res.damage, trueCrit: res.trueCrit };
  }

  performTacticalSkill(): boolean {
    if (this.tacticalCooldown > 0 || this.staminaFloat < TACTICAL_SKILL_STAMINA) {
      return false;
    }
    this.staminaFloat = Math.max(0, this.staminaFloat - TACTICAL_SKILL_STAMINA);
    this.slot.stats.stamina = Math.floor(this.staminaFloat);
    this.tacticalCooldown = TACTICAL_SKILL_COOLDOWN;
    this.dirty = true;

    if (this.tacticalSkillId === "shadow_feint") {
      const nearest = this.enemies
        .slice()
        .sort(
          (a, b) =>
            Math.hypot(a.x - this.playerX, a.y - this.playerY) -
            Math.hypot(b.x - this.playerX, b.y - this.playerY)
        )[0];
      if (nearest && Math.hypot(nearest.x - this.playerX, nearest.y - this.playerY) <= 4.0) {
        const flankX = nearest.x - nearest.facingX * 1.1;
        const flankY = nearest.y - nearest.facingY * 1.1;
        if (this.isWalkable(flankX, flankY)) {
          this.playerX = flankX;
          this.playerY = flankY;
        }
        nearest.exposedTimer = 4.5;
        this.pushLog("combat", `Shadow Feint slipped behind ${nearest.label} (Exposed!).`);
        return true;
      }
    }

    if (this.tacticalSkillId === "evasive_step") {
      const stepX = this.playerX + this.facingX * 1.4;
      const stepY = this.playerY + this.facingY * 1.4;
      if (this.isWalkable(stepX, stepY)) {
        this.playerX = stepX;
        this.playerY = stepY;
      }
      this.guardBuffTimer = 1.8;
      this.pushLog("combat", "Evasive Step repositioned with brief guard stance.");
      return true;
    }

    this.guardBuffTimer = 3.2;
    this.pushLog(
      "combat",
      `${this.tacticalSkillId === "stasis_ward" ? "Stasis Ward" : "Shield Guard"} active (50% damage mitigation).`
    );
    return true;
  }

  applyPlayerDamage(rawDamage: number, sourceLabel: string, seedOverride?: number): {
    finalDamage: number;
    lastStandOutcome: DiceRollOutcome | null;
    fell: boolean;
  } {
    if (this.invulnerableTimer > 0) {
      return { finalDamage: 0, lastStandOutcome: null, fell: false };
    }

    const damage = Math.max(1, rawDamage);
    this.slot.stats.hp = Math.max(0, this.slot.stats.hp - damage);
    this.dirty = true;

    if (this.slot.stats.hp > 0) {
      this.pushLog("combat", `${sourceLabel} dealt ${damage} damage (${this.slot.stats.hp}/${this.slot.stats.maxHp} HP).`);
      return { finalDamage: damage, lastStandOutcome: null, fell: false };
    }

    if (!this.lastStandUsed) {
      this.lastStandUsed = true;
      const mod = Math.floor(this.slot.stats.armor / 4);
      const outcome = this.recordDiceRoll("last_stand", mod, 11, seedOverride);
      if (outcome.success) {
        const pct = outcome.effectCode === "defy_death_surge" ? 0.4 : 0.25;
        this.slot.stats.hp = Math.max(1, Math.round(this.slot.stats.maxHp * pct));
        this.invulnerableTimer = 2.5;
        if (outcome.effectCode === "defy_death_surge") {
          this.staminaFloat = this.slot.stats.maxStamina;
          this.slot.stats.stamina = this.slot.stats.maxStamina;
        }
        return { finalDamage: damage, lastStandOutcome: outcome, fell: false };
      }
      this.recoverAtCampfire();
      return { finalDamage: damage, lastStandOutcome: outcome, fell: true };
    }

    this.recoverAtCampfire();
    return { finalDamage: damage, lastStandOutcome: null, fell: true };
  }

  private recoverAtCampfire(): void {
    this.playerX = 7.5;
    this.playerY = 7.5;
    this.slot.stats.hp = Math.max(1, Math.round(this.slot.stats.maxHp * 0.5));
    this.staminaFloat = this.slot.stats.maxStamina;
    this.slot.stats.stamina = this.slot.stats.maxStamina;
    this.invulnerableTimer = 2.0;
    this.lastStandUsed = false;
    this.updateVisibility();
    this.pushLog(
      "hazard",
      "Fallen at Death's Door! Dragged back to the Wayfarer Campfire at 50% HP."
    );
  }

  performFateOverride(seedOverride?: number): {
    triggered: boolean;
    outcome: DiceRollOutcome | null;
    shouldSave: boolean;
  } {
    const { cx, cy } = worldToChunk(Math.floor(this.playerX), Math.floor(this.playerY));
    const chunk = this.getChunk(cx, cy);
    const activeHazards = chunk.hazards.filter((h) => !this.suppressedHazards.has(h.id));
    if (activeHazards.length === 0) {
      this.pushLog("info", "No active hazards nearby to override.");
      return { triggered: false, outcome: null, shouldSave: false };
    }

    const mod = Math.floor(this.slot.stats.hazardResist / 10);
    const outcome = this.recordDiceRoll("fate_breach", mod, 11, seedOverride);
    if (outcome.success) {
      for (const h of activeHazards) {
        this.suppressedHazards.add(h.id);
      }
      this.guardBuffTimer = Math.max(this.guardBuffTimer, 3.0);
      this.awardExp((outcome.bonusRoll ?? 1) * 12);
    } else {
      this.applyPlayerDamage((outcome.bonusRoll ?? 2) * 2, "Fate Breach Backlash");
    }
    this.dirty = true;
    return { triggered: true, outcome, shouldSave: true };
  }

  findNearestWanderingCompanion(maxDistance = 1.9): WanderingCompanionEntity | null {
    let best: WanderingCompanionEntity | null = null;
    let bestDist = maxDistance;
    for (const c of this.wanderingCompanions) {
      if (c.negotiated) {
        continue;
      }
      const dist = Math.hypot(c.x - this.playerX, c.y - this.playerY);
      if (dist <= bestDist) {
        bestDist = dist;
        best = c;
      }
    }
    return best;
  }

  attemptCompanionContract(
    target: WanderingCompanionEntity,
    seedOverride?: number
  ): { bound: boolean; outcome: DiceRollOutcome | null } {
    if (this.slot.companions.length >= MAX_COMPANIONS) {
      this.pushLog("info", `Companion roster full (${MAX_COMPANIONS}/${MAX_COMPANIONS}).`);
      return { bound: false, outcome: null };
    }
    target.negotiated = true;
    this.visitedPois.add(target.id);

    const mod = Math.floor(this.slot.stats.perception / 4);
    const outcome = this.recordDiceRoll("companion_contract", mod, 12, seedOverride);
    if (!outcome.success) {
      this.dirty = true;
      return { bound: false, outcome };
    }

    const maxHp = Math.round((target.maxHp * outcome.multiplierPct) / 100);
    const record: CompanionRecord = {
      companionId: target.companionId,
      name: target.name,
      hp: maxHp,
      maxHp,
      attack: target.attack
    };
    this.slot.companions.push(record);
    this.activeCompanions.push({
      record,
      x: target.x,
      y: target.y,
      attackCooldown: 0
    });
    this.wanderingCompanions = this.wanderingCompanions.filter((c) => c.id !== target.id);
    this.dirty = true;
    return { bound: true, outcome };
  }

  step(inputX: number, inputY: number, dtSec: number): boolean {
    const dt = Math.min(0.1, Math.max(0, dtSec));
    let biomeChanged = false;

    this.dashTimer = Math.max(0, this.dashTimer - dt);
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.strikeCooldown = Math.max(0, this.strikeCooldown - dt);
    this.primaryCooldown = Math.max(0, this.primaryCooldown - dt);
    this.tacticalCooldown = Math.max(0, this.tacticalCooldown - dt);
    this.guardBuffTimer = Math.max(0, this.guardBuffTimer - dt);
    this.invulnerableTimer = Math.max(0, this.invulnerableTimer - dt);
    this.hazardCooldown = Math.max(0, this.hazardCooldown - dt);

    for (const fx of this.strikeFeedbacks) {
      fx.timer -= dt;
    }
    this.strikeFeedbacks = this.strikeFeedbacks.filter((fx) => fx.timer > 0);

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
      this.ensureSurroundingSpawns();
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
      const steppedHazard = chunk.hazards.find(
        (h) => h.localX === lx && h.localY === ly && !this.suppressedHazards.has(h.id)
      );
      if (steppedHazard) {
        const resistFactor = Math.max(0.25, 1 - this.slot.stats.hazardResist / 100);
        const dmg = Math.max(1, Math.round(10 * resistFactor));
        this.hazardCooldown = 1.1;
        this.applyPlayerDamage(dmg, steppedHazard.label);
      }
    }

    this.stepEnemies(dt);
    this.stepCompanions(dt);

    return biomeChanged;
  }

  private stepEnemies(dt: number): void {
    for (const enemy of this.enemies) {
      enemy.attackCooldown = Math.max(0, enemy.attackCooldown - dt);
      enemy.exposedTimer = Math.max(0, enemy.exposedTimer - dt);
      enemy.hitFlashTimer = Math.max(0, enemy.hitFlashTimer - dt);

      const dx = this.playerX - enemy.x;
      const dy = this.playerY - enemy.y;
      const dist = Math.hypot(dx, dy);

      if (dist > 14) {
        continue;
      }
      if (!enemy.aggroed && dist <= enemy.aggroRange) {
        enemy.aggroed = true;
        this.pushLog("combat", `${enemy.label} spotted you!`);
      }
      if (!enemy.aggroed) {
        continue;
      }
      if (dist > enemy.aggroRange * 1.9) {
        enemy.aggroed = false;
        enemy.windupTimer = 0;
        continue;
      }

      if (enemy.windupTimer > 0) {
        enemy.windupTimer -= dt;
        if (enemy.windupTimer <= 0) {
          enemy.windupTimer = 0;
          enemy.attackCooldown = 1.5;
          if (dist <= 1.65) {
            const dmg = calculateDeterministicDamage(
              enemy.attack,
              this.slot.stats.armor,
              0,
              this.isGuarding()
            );
            this.applyPlayerDamage(dmg, enemy.label);
          }
        }
        continue;
      }

      if (dist > 0.01) {
        enemy.facingX = dx / dist;
        enemy.facingY = dy / dist;
      }

      if (dist <= 1.3 && enemy.attackCooldown <= 0) {
        enemy.windupTimer = 0.85;
      } else if (dist > 1.15) {
        const nextX = enemy.x + enemy.facingX * enemy.speed * dt;
        const nextY = enemy.y + enemy.facingY * enemy.speed * dt;
        if (this.isWalkable(nextX, enemy.y)) {
          enemy.x = nextX;
        }
        if (this.isWalkable(enemy.x, nextY)) {
          enemy.y = nextY;
        }
      }
    }
  }

  private stepCompanions(dt: number): void {
    for (let i = 0; i < this.activeCompanions.length; i += 1) {
      const comp = this.activeCompanions[i];
      comp.attackCooldown = Math.max(0, comp.attackCooldown - dt);

      const targetEnemy = this.enemies
        .filter((e) => e.aggroed && Math.hypot(e.x - this.playerX, e.y - this.playerY) <= 6.5)
        .sort(
          (a, b) => Math.hypot(a.x - comp.x, a.y - comp.y) - Math.hypot(b.x - comp.x, b.y - comp.y)
        )[0];

      if (targetEnemy) {
        const dx = targetEnemy.x - comp.x;
        const dy = targetEnemy.y - comp.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= 1.35 && comp.attackCooldown <= 0) {
          comp.attackCooldown = 1.6;
          this.damageEnemy(targetEnemy, comp.record.attack, 0, false);
        } else if (dist > 1.2) {
          comp.x += (dx / dist) * 2.9 * dt;
          comp.y += (dy / dist) * 2.9 * dt;
        }
      } else {
        const anchorX = this.playerX - this.facingX * (1.1 + i * 0.6);
        const anchorY = this.playerY - this.facingY * (1.1 + i * 0.6);
        const dx = anchorX - comp.x;
        const dy = anchorY - comp.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.45) {
          comp.x += (dx / dist) * Math.min(dist, 3.2 * dt);
          comp.y += (dy / dist) * Math.min(dist, 3.2 * dt);
        }
      }
    }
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

  interactNearestPoi(seedOverride?: number): {
    interacted: boolean;
    shouldSave: boolean;
    message: string;
    diceOutcome?: DiceRollOutcome | null;
  } {
    const nearbyCompanion = this.findNearestWanderingCompanion();
    if (nearbyCompanion) {
      const res = this.attemptCompanionContract(nearbyCompanion, seedOverride);
      return {
        interacted: true,
        shouldSave: true,
        message: res.outcome?.summary ?? "Companion contract attempted.",
        diceOutcome: res.outcome
      };
    }

    const nearby = this.findNearestPoi();
    if (!nearby) {
      return {
        interacted: false,
        shouldSave: false,
        message: "No nearby landmark or wanderer to interact with."
      };
    }

    const { poi, visited } = nearby;
    if (poi.kind === "campfire") {
      this.slot.stats.hp = this.slot.stats.maxHp;
      this.staminaFloat = this.slot.stats.maxStamina;
      this.slot.stats.stamina = this.slot.stats.maxStamina;
      this.lastStandUsed = false;
      for (const comp of this.activeCompanions) {
        comp.record.hp = comp.record.maxHp;
      }
      this.dirty = true;
      const msg = "Rested at Wayfarer Campfire: HP, Stamina & Last Stand restored and saved.";
      this.pushLog("save", msg);
      return { interacted: true, shouldSave: true, message: msg };
    }

    if (poi.kind === "boss_gate") {
      const msg = `${poi.label} hums with dark power. Boss arenas unlock in S6.`;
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

    if (poi.kind === "shrine_fate") {
      const outcome = this.recordDiceRoll(
        "fate_breach",
        Math.floor(this.slot.stats.hazardResist / 10),
        11,
        seedOverride
      );
      if (outcome.success) {
        const { cx, cy } = worldToChunk(Math.floor(this.playerX), Math.floor(this.playerY));
        for (const h of this.getChunk(cx, cy).hazards) {
          this.suppressedHazards.add(h.id);
        }
        this.awardExp((outcome.bonusRoll ?? 2) * 12);
      } else {
        this.applyPlayerDamage((outcome.bonusRoll ?? 2) * 2, "Shrine of Fate Backlash");
      }
      return { interacted: true, shouldSave: true, message: outcome.summary, diceOutcome: outcome };
    }

    if (poi.kind === "relic_chest") {
      const outcome = this.recordDiceRoll("relic_awakening", 0, 0, seedOverride);
      if (outcome.effectCode === "relic_might") {
        this.slot.stats.attack += 3;
        this.awardExp(40);
      } else if (outcome.effectCode === "relic_ward") {
        this.slot.stats.armor += 2;
        this.slot.stats.maxHp += 10;
        this.slot.stats.hp += 10;
      } else {
        this.slot.stats.critSetup += 2;
        this.awardExp(25);
      }
      return { interacted: true, shouldSave: true, message: outcome.summary, diceOutcome: outcome };
    }

    if (poi.kind === "cursed_altar") {
      const outcome = this.recordDiceRoll("cursed_bargain", 0, 0, seedOverride);
      if (outcome.effectCode === "bargain_power") {
        this.slot.stats.attack += 5;
        this.applyPlayerDamage(15, "Cursed Bargain Altar");
      } else {
        this.slot.stats.attack += 2;
        this.applyPlayerDamage(22, "Cursed Bargain Altar");
      }
      return { interacted: true, shouldSave: true, message: outcome.summary, diceOutcome: outcome };
    }

    const msg = `Interacted with ${poi.label}.`;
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
      companions: this.slot.companions.map((c) => ({ ...c })),
      stats: {
        ...this.slot.stats,
        stamina: Math.floor(this.staminaFloat)
      },
      visitedPois: Array.from(this.visitedPois),
      exploredTiles: trimmedExplored
    };
  }
}
