import { isNonEmptyString, safeParseJsonRecord } from "../utils/sanitize.ts";
import type { AccountRecord, AccountStore, StorageLike } from "./types.ts";

const ACCOUNTS_KEY = "eunioa:accounts:v1";
const SESSION_KEY = "eunioa:session:v1";

export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

function isValidAccountShape(value: unknown): value is AccountRecord {
  if (value === null || typeof value !== "object") {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    isNonEmptyString(candidate.username) &&
    isNonEmptyString(candidate.passwordSalt) &&
    isNonEmptyString(candidate.passwordHash) &&
    typeof candidate.createdAtMs === "number" &&
    candidate.milestones !== null &&
    typeof candidate.milestones === "object" &&
    Array.isArray(candidate.activeCampaigns) &&
    Array.isArray(candidate.runHistory)
  );
}

function sanitizeAccountRecord(record: AccountRecord): AccountRecord {
  return {
    username: record.username,
    normalizedUsername: normalizeUsername(record.username),
    passwordSalt: record.passwordSalt,
    passwordHash: record.passwordHash,
    createdAtMs: record.createdAtMs,
    milestones: {
      customClassUnlocked: Boolean(record.milestones.customClassUnlocked),
      devUnlockCustomClass: Boolean(record.milestones.devUnlockCustomClass),
      bossesDefeated: Array.isArray(record.milestones.bossesDefeated)
        ? [...record.milestones.bossesDefeated]
        : [],
      totalRunsCompleted: Number(record.milestones.totalRunsCompleted) || 0,
      totalRunsAttempted: Number(record.milestones.totalRunsAttempted) || 0
    },
    activeCampaigns: [...record.activeCampaigns],
    runHistory: [...record.runHistory]
  };
}

export class LocalStorageAccountStore implements AccountStore {
  private readonly storage: StorageLike;

  constructor(storage: StorageLike) {
    this.storage = storage;
  }

  private readMap(): Record<string, AccountRecord> {
    const raw = this.storage.getItem(ACCOUNTS_KEY);
    if (!raw) {
      return Object.create(null) as Record<string, AccountRecord>;
    }
    const parsed = safeParseJsonRecord(raw);
    const out: Record<string, AccountRecord> = Object.create(null) as Record<string, AccountRecord>;
    for (const [key, value] of Object.entries(parsed)) {
      if (isValidAccountShape(value)) {
        out[key] = sanitizeAccountRecord(value);
      }
    }
    return out;
  }

  private writeMap(map: Record<string, AccountRecord>): void {
    this.storage.setItem(ACCOUNTS_KEY, JSON.stringify(map));
  }

  getAccount(username: string): AccountRecord | null {
    const key = normalizeUsername(username);
    const map = this.readMap();
    const record = map[key];
    return record ? sanitizeAccountRecord(record) : null;
  }

  saveAccount(record: AccountRecord): void {
    const clean = sanitizeAccountRecord(record);
    const map = this.readMap();
    map[clean.normalizedUsername] = clean;
    this.writeMap(map);
  }

  hasAccount(username: string): boolean {
    const key = normalizeUsername(username);
    const map = this.readMap();
    return Object.prototype.hasOwnProperty.call(map, key);
  }

  listUsernames(): string[] {
    const map = this.readMap();
    return Object.values(map).map((account) => account.username);
  }

  getActiveSessionUsername(): string | null {
    const raw = this.storage.getItem(SESSION_KEY);
    return raw ? raw : null;
  }

  setActiveSessionUsername(username: string): void {
    this.storage.setItem(SESSION_KEY, normalizeUsername(username));
  }

  clearSession(): void {
    this.storage.removeItem(SESSION_KEY);
  }
}
