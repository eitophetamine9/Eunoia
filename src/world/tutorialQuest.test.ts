import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { CampaignSlotRecord, StorageLike } from "../auth/types.ts";
import { localBuildCalculator } from "../campaign/roster.ts";
import { localWorldGenerator, WorldSimulation } from "./engine.ts";
import { isTutorialDone, resetTutorialProgress, TutorialQuestTracker } from "./tutorialQuest.ts";

function makeMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    }
  };
}

function makeSlot(): CampaignSlotRecord {
  const build = localBuildCalculator.computeBuildStats("race_human", "class_warden", null);
  assert.equal(build.ok, true);
  return {
    slotId: "slot_tut",
    campaignName: "Tutorial Test",
    seed: 104201,
    startingBiome: "biome_ashen_citadel",
    biome: "biome_ashen_citadel",
    position: { x: 7, y: 7 },
    raceId: "race_human",
    classId: "class_warden",
    customClass: null,
    difficulty: "wanderer",
    level: 1,
    exp: 0,
    stats: build.stats,
    companions: [],
    bossesDefeated: [],
    visitedPois: [],
    exploredTiles: [],
    createdAtMs: 1,
    updatedAtMs: 1
  };
}

describe("In-Game Guided Tutorial Quest", () => {
  it("progresses through all 5 steps, resolves canvas beacons, and persists completion", () => {
    const storage = makeMemoryStorage();
    const sim = new WorldSimulation(makeSlot(), localWorldGenerator);
    const tracker = new TutorialQuestTracker("warden_test", 7.5, 7.5, storage);

    assert.equal(tracker.isActive(), true);
    assert.equal(tracker.getCurrentStep()?.id, "move");

    let moveRes = tracker.recordPosition(9.0, 7.5);
    assert.equal(moveRes.stepCompleted, null);
    moveRes = tracker.recordPosition(11.0, 7.5);
    assert.equal(moveRes.stepCompleted?.id, "move");
    assert.equal(tracker.getCurrentStep()?.id, "dash");

    const dashRes = tracker.recordEvent("dash");
    assert.equal(dashRes.stepCompleted?.id, "dash");
    assert.equal(tracker.getCurrentStep()?.id, "dialogue");
    assert.ok(tracker.getBeaconTarget(sim));

    tracker.recordEvent("dialogue");
    assert.equal(tracker.getCurrentStep()?.id, "strike");
    assert.ok(tracker.getBeaconTarget(sim));

    tracker.recordEvent("strike");
    assert.equal(tracker.getCurrentStep()?.id, "campfire");
    assert.equal(tracker.getBeaconTarget(sim)?.label, "Rest at Campfire");

    const finalRes = tracker.recordEvent("campfire");
    assert.equal(finalRes.allDone, true);
    assert.equal(tracker.isActive(), false);
    assert.equal(isTutorialDone(storage, "warden_test"), true);

    resetTutorialProgress(storage, "warden_test");
    assert.equal(isTutorialDone(storage, "warden_test"), false);
  });

  it("supports one-click skip persisted per account", () => {
    const storage = makeMemoryStorage();
    const tracker = new TutorialQuestTracker("skipper", 7.5, 7.5, storage);
    tracker.skip();
    assert.equal(tracker.isActive(), false);
    assert.equal(isTutorialDone(storage, "skipper"), true);
  });
});
