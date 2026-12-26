import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { CampaignSlotRecord } from "../auth/types.ts";
import { localBuildCalculator } from "../campaign/roster.ts";
import {
  buildActionOutcomeDialogue,
  buildBossAwakeningDialogue,
  buildInteractionDialogue,
  detectInteractionTarget,
  formatInteractionPrompt
} from "./dialogue.ts";
import { localWorldGenerator, WorldSimulation } from "./engine.ts";

function makeSlot(biome = "biome_ashen_citadel"): CampaignSlotRecord {
  const build = localBuildCalculator.computeBuildStats("race_human", "class_warden", null);
  assert.equal(build.ok, true);
  return {
    slotId: "slot_dialogue_test",
    campaignName: "Dialogue Verification",
    seed: 90210,
    startingBiome: biome,
    biome,
    position: { x: 7, y: 7 },
    raceId: "race_human",
    classId: "class_warden",
    customClass: null,
    difficulty: "oathsworn",
    level: 2,
    exp: 10,
    stats: build.stats,
    companions: [],
    bossesDefeated: [],
    visitedPois: [],
    exploredTiles: [],
    createdAtMs: 1,
    updatedAtMs: 1
  };
}

describe("RPG Dialogue & World Interaction Builder", () => {
  it("builds interactive choice trees for wandering companions, campfires, shrines, altars, and boss gates", () => {
    const sim = new WorldSimulation(makeSlot(), localWorldGenerator);

    const wanderer = sim.wanderingCompanions[0];
    assert.ok(wanderer);
    sim.playerX = wanderer.x;
    sim.playerY = wanderer.y;
    const npcTarget = detectInteractionTarget(sim);
    assert.equal(npcTarget.kind, "wandering_companion");
    assert.equal(formatInteractionPrompt(npcTarget).buttonLabel, "Speak [E]");

    const npcScript = buildInteractionDialogue(sim, npcTarget);
    assert.equal(npcScript.pages.length, 2);
    assert.ok(npcScript.pages[1].choices?.some((c) => c.action === "interact_poi"));
    assert.ok(npcScript.pages[1].choices?.some((c) => c.action === "branch_lore"));

    const originChunk = sim.getChunk(0, 0);
    const campfire = originChunk.pois.find((p) => p.kind === "campfire");
    assert.ok(campfire);
    sim.playerX = campfire.localX + 0.5;
    sim.playerY = campfire.localY + 0.5;
    const fireTarget = detectInteractionTarget(sim);
    assert.equal(fireTarget.kind, "poi");
    const fireScript = buildInteractionDialogue(sim, fireTarget);
    assert.equal(fireScript.pages[0].speaker, "Wayfarer Campfire");
    assert.ok(fireScript.pages[0].choices?.some((c) => c.action === "interact_poi"));
    assert.ok(fireScript.pages[0].choices?.some((c) => c.action === "branch_tip"));

    const bossChunk = sim.getChunk(2, 0);
    const gate = bossChunk.pois.find((p) => p.kind === "boss_gate");
    assert.ok(gate);
    sim.playerX = bossChunk.cx * 16 + gate.localX + 0.5;
    sim.playerY = bossChunk.cy * 16 + gate.localY + 0.5;
    const gateTarget = detectInteractionTarget(sim);
    assert.equal(gateTarget.kind, "poi");
    const gateScript = buildInteractionDialogue(sim, gateTarget);
    assert.equal(gateScript.pages[0].speaker, "Boss Sanctum Gate");
    assert.ok(gateScript.pages[0].choices?.some((c) => c.action === "interact_poi"));
  });

  it("handles bound companion dialogue, hazard inspection, ambient surroundings, and boss awakening lines", () => {
    const slot = makeSlot("biome_whispering_glade");
    slot.companions = [
      {
        companionId: "companion_moon_hound",
        name: "Moon Hound",
        hp: 45,
        maxHp: 45,
        attack: 10
      }
    ];
    const sim = new WorldSimulation(slot, localWorldGenerator);

    sim.playerX = 1.5;
    sim.playerY = 1.5;
    sim.activeCompanions[0].x = 1.5;
    sim.activeCompanions[0].y = 1.5;
    const boundTarget = detectInteractionTarget(sim);
    assert.equal(boundTarget.kind, "bound_companion");
    const boundScript = buildInteractionDialogue(sim, boundTarget);
    assert.equal(boundScript.pages[0].speaker, "Moon Hound");
    assert.ok(boundScript.pages[0].choices?.some((c) => c.action === "branch_lore"));

    const ambientScript = buildInteractionDialogue(sim, {
      kind: "ambient",
      biomeId: "biome_whispering_glade"
    });
    assert.equal(ambientScript.pages[0].speaker, "Whispering Glade");
    assert.ok(ambientScript.pages[0].text.includes("Whispering Glade"));

    const boss = sim.summonBossAtGate("gate_test", "biome_whispering_glade", 32, 8);
    assert.ok(boss);
    const intro = buildBossAwakeningDialogue(boss);
    assert.equal(intro.pages[0].speaker, boss.spec.name);
    assert.equal(intro.pages[0].voice, "boss");

    const outcome = buildActionOutcomeDialogue(
      "Relic Chest",
      "Result",
      "poi_relic_chest",
      "ember",
      "Awakened a gleaming blade."
    );
    assert.equal(outcome.pages[0].text, "Awakened a gleaming blade.");
  });
});
