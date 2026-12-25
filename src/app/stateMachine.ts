import type { AccountRecord, CampaignSlotRecord, RunHistoryRecord } from "../auth/types.ts";

export interface RunSummaryPayload {
  account: AccountRecord;
  finalSlot: CampaignSlotRecord;
  archivedRun: RunHistoryRecord;
  reason: string;
  newlyUnlockedCustomClass: boolean;
}

export type AppScreen =
  | { kind: "landing" }
  | { kind: "hub" }
  | { kind: "world"; slotId: string }
  | { kind: "summary"; summary: RunSummaryPayload };

export type AppEvent =
  | { type: "AUTHENTICATED" }
  | { type: "LAUNCH_CAMPAIGN"; slotId: string }
  | { type: "FINISH_RUN"; summary: RunSummaryPayload }
  | { type: "EXIT_TO_HUB" }
  | { type: "RETURN_FROM_SUMMARY" }
  | { type: "SIGN_OUT" };

export function initialAppScreen(hasSession: boolean): AppScreen {
  return hasSession ? { kind: "hub" } : { kind: "landing" };
}

export function transitionAppScreen(state: AppScreen, event: AppEvent): AppScreen {
  switch (event.type) {
    case "SIGN_OUT":
      return { kind: "landing" };
    case "AUTHENTICATED":
      return state.kind === "landing" ? { kind: "hub" } : state;
    case "LAUNCH_CAMPAIGN":
      return state.kind === "hub" ? { kind: "world", slotId: event.slotId } : state;
    case "EXIT_TO_HUB":
      return state.kind === "world" ? { kind: "hub" } : state;
    case "FINISH_RUN":
      return state.kind === "world" ? { kind: "summary", summary: event.summary } : state;
    case "RETURN_FROM_SUMMARY":
      return state.kind === "summary" ? { kind: "hub" } : state;
  }
}
