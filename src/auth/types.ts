export interface AccountMilestones {
  customClassUnlocked: boolean;
  devUnlockCustomClass: boolean;
  bossesDefeated: string[];
  totalRunsCompleted: number;
  totalRunsAttempted: number;
}

export interface CampaignSlotSummary {
  slotId: string;
  seed: number;
  biome: string;
  raceId: string;
  classId: string;
  level: number;
  exp: number;
  difficulty: string;
  updatedAtMs: number;
}

export interface RunHistoryRecord {
  runId: string;
  seed: number;
  raceId: string;
  classId: string;
  outcome: string;
  bossesDefeated: string[];
  finalLevel: number;
  endedAtMs: number;
}

export interface AccountRecord {
  username: string;
  normalizedUsername: string;
  passwordSalt: string;
  passwordHash: string;
  createdAtMs: number;
  milestones: AccountMilestones;
  activeCampaigns: CampaignSlotSummary[];
  runHistory: RunHistoryRecord[];
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface AccountStore {
  getAccount(username: string): AccountRecord | null;
  saveAccount(record: AccountRecord): void;
  hasAccount(username: string): boolean;
  listUsernames(): string[];
  getActiveSessionUsername(): string | null;
  setActiveSessionUsername(username: string): void;
  clearSession(): void;
}

export type AuthActionResult =
  | { ok: true; account: AccountRecord }
  | { ok: false; code: string; message: string };
