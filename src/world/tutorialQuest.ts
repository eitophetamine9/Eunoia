import type { StorageLike } from "../auth/types.ts";
import { CHUNK_SIZE, type WorldSimulation, worldToChunk } from "./engine.ts";

export type TutorialStepId = "move" | "dash" | "dialogue" | "strike" | "campfire";

export interface TutorialQuestStep {
  id: TutorialStepId;
  title: string;
  hint: string;
  keyBadge: string;
}

export const TUTORIAL_QUEST_STEPS: TutorialQuestStep[] = [
  {
    id: "move",
    title: "Take your first steps",
    hint: "Roam 4 tiles across the clearing to clear the Fog of War.",
    keyBadge: "WASD / Stick"
  },
  {
    id: "dash",
    title: "Brace with Dash & Guard",
    hint: "Surge clear of danger while halving incoming damage.",
    keyBadge: "Space / Dash"
  },
  {
    id: "dialogue",
    title: "Speak or inspect the world",
    hint: "Approach a wanderer or landmark and open the dialogue box.",
    keyBadge: "E / Speak"
  },
  {
    id: "strike",
    title: "Test your steel",
    hint: "Land a Basic Strike or Primary Skill on a nearby foe.",
    keyBadge: "Click / J / 1"
  },
  {
    id: "campfire",
    title: "Rest at a Wayfarer Campfire",
    hint: "Restore HP, Stamina & Last Stand and save your campaign.",
    keyBadge: "E at Campfire"
  }
];

function storageKeyFor(username: string): string {
  return `eunioa:tutorial_done:${username.trim().toLowerCase()}:v1`;
}

export function isTutorialDone(storage: StorageLike | null, username: string): boolean {
  if (!storage) {
    return false;
  }
  return storage.getItem(storageKeyFor(username)) === "1";
}

export function markTutorialDone(storage: StorageLike | null, username: string): void {
  storage?.setItem(storageKeyFor(username), "1");
}

export function resetTutorialProgress(storage: StorageLike | null, username: string): void {
  storage?.removeItem(storageKeyFor(username));
}

export class TutorialQuestTracker {
  private readonly storage: StorageLike | null;
  private readonly username: string;
  private completed = new Set<TutorialStepId>();
  private active: boolean;
  private distanceMoved = 0;
  private lastX: number;
  private lastY: number;

  constructor(
    username: string,
    startX: number,
    startY: number,
    storage: StorageLike | null = null
  ) {
    this.username = username;
    this.storage = storage;
    this.lastX = startX;
    this.lastY = startY;
    this.active = !isTutorialDone(storage, username);
  }

  isActive(): boolean {
    return this.active;
  }

  getCompletedCount(): number {
    return this.completed.size;
  }

  getTotalSteps(): number {
    return TUTORIAL_QUEST_STEPS.length;
  }

  getCurrentStep(): TutorialQuestStep | null {
    if (!this.active) {
      return null;
    }
    return TUTORIAL_QUEST_STEPS.find((s) => !this.completed.has(s.id)) ?? null;
  }

  skip(): void {
    this.active = false;
    markTutorialDone(this.storage, this.username);
  }

  restart(startX: number, startY: number): void {
    resetTutorialProgress(this.storage, this.username);
    this.completed.clear();
    this.distanceMoved = 0;
    this.lastX = startX;
    this.lastY = startY;
    this.active = true;
  }

  recordPosition(x: number, y: number): { stepCompleted: TutorialQuestStep | null; allDone: boolean } {
    if (!this.active || this.completed.has("move")) {
      this.lastX = x;
      this.lastY = y;
      return { stepCompleted: null, allDone: false };
    }
    const delta = Math.hypot(x - this.lastX, y - this.lastY);
    this.lastX = x;
    this.lastY = y;
    if (delta < 4) {
      this.distanceMoved += delta;
    }
    if (this.distanceMoved >= 3.2) {
      return this.completeStep("move");
    }
    return { stepCompleted: null, allDone: false };
  }

  recordEvent(stepId: Exclude<TutorialStepId, "move">): {
    stepCompleted: TutorialQuestStep | null;
    allDone: boolean;
  } {
    if (!this.active) {
      return { stepCompleted: null, allDone: false };
    }
    return this.completeStep(stepId);
  }

  private completeStep(id: TutorialStepId): {
    stepCompleted: TutorialQuestStep | null;
    allDone: boolean;
  } {
    if (this.completed.has(id)) {
      return { stepCompleted: null, allDone: false };
    }
    this.completed.add(id);
    const step = TUTORIAL_QUEST_STEPS.find((s) => s.id === id) ?? null;
    const allDone = this.completed.size >= TUTORIAL_QUEST_STEPS.length;
    if (allDone) {
      this.active = false;
      markTutorialDone(this.storage, this.username);
    }
    return { stepCompleted: step, allDone };
  }

  getBeaconTarget(sim: WorldSimulation): { x: number; y: number; label: string } | null {
    const step = this.getCurrentStep();
    if (!step) {
      return null;
    }

    if (step.id === "dialogue") {
      const comp = sim.wanderingCompanions.find((c) => !c.negotiated);
      if (comp) {
        return { x: comp.x, y: comp.y, label: `Speak: ${comp.name}` };
      }
    }

    if (step.id === "strike") {
      const nearestEnemy = sim.enemies
        .slice()
        .sort(
          (a, b) =>
            Math.hypot(a.x - sim.playerX, a.y - sim.playerY) -
            Math.hypot(b.x - sim.playerX, b.y - sim.playerY)
        )[0];
      if (nearestEnemy) {
        return { x: nearestEnemy.x, y: nearestEnemy.y, label: `Engage: ${nearestEnemy.label}` };
      }
    }

    if (step.id === "campfire") {
      const center = worldToChunk(Math.floor(sim.playerX), Math.floor(sim.playerY));
      let best: { x: number; y: number; dist: number } | null = null;
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          const chunk = sim.getChunk(center.cx + dx, center.cy + dy);
          for (const poi of chunk.pois) {
            if (poi.kind !== "campfire") {
              continue;
            }
            const wx = chunk.cx * CHUNK_SIZE + poi.localX + 0.5;
            const wy = chunk.cy * CHUNK_SIZE + poi.localY + 0.5;
            const dist = Math.hypot(wx - sim.playerX, wy - sim.playerY);
            if (!best || dist < best.dist) {
              best = { x: wx, y: wy, dist };
            }
          }
        }
      }
      if (best) {
        return { x: best.x, y: best.y, label: "Rest at Campfire" };
      }
    }

    return null;
  }
}
