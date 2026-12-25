import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { AccountRecord, CampaignSlotRecord, RunHistoryRecord } from "../auth/types.ts";
import { initialAppScreen, transitionAppScreen } from "./stateMachine.ts";

const stubAccount = { username: "dev_warden" } as AccountRecord;
const stubSlot = { slotId: "slot_1" } as CampaignSlotRecord;
const stubRun = { runId: "run_1", outcome: "victory" } as RunHistoryRecord;

describe("AppScreen State Machine", () => {
  it("enforces valid transitions across landing, hub, world, and summary", () => {
    let screen = initialAppScreen(false);
    assert.deepEqual(screen, { kind: "landing" });

    screen = transitionAppScreen(screen, { type: "LAUNCH_CAMPAIGN", slotId: "slot_1" });
    assert.deepEqual(screen, { kind: "landing" });

    screen = transitionAppScreen(screen, { type: "AUTHENTICATED" });
    assert.deepEqual(screen, { kind: "hub" });

    screen = transitionAppScreen(screen, { type: "LAUNCH_CAMPAIGN", slotId: "slot_1" });
    assert.deepEqual(screen, { kind: "world", slotId: "slot_1" });

    screen = transitionAppScreen(screen, {
      type: "FINISH_RUN",
      summary: {
        account: stubAccount,
        finalSlot: stubSlot,
        archivedRun: stubRun,
        reason: "Victory",
        newlyUnlockedCustomClass: true
      }
    });
    assert.equal(screen.kind, "summary");

    screen = transitionAppScreen(screen, { type: "RETURN_FROM_SUMMARY" });
    assert.deepEqual(screen, { kind: "hub" });

    screen = transitionAppScreen(screen, { type: "SIGN_OUT" });
    assert.deepEqual(screen, { kind: "landing" });
  });
});
