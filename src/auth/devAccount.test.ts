import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { describe, it } from "node:test";
import { localBuildCalculator } from "../campaign/roster.ts";
import type { CredentialHasher } from "../wasm/bridge.ts";
import {
  DEV_ACCOUNT_PASSWORD,
  DEV_ACCOUNT_USERNAME,
  ensureDevAccount,
  signInAsDevAccount
} from "./devAccount.ts";
import { AuthService } from "./service.ts";
import { LocalStorageAccountStore } from "./storage.ts";
import type { StorageLike } from "./types.ts";

class MemoryStorage implements StorageLike {
  readonly backing = new Map<string, string>();

  getItem(key: string): string | null {
    return this.backing.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.backing.set(key, value);
  }

  removeItem(key: string): void {
    this.backing.delete(key);
  }
}

const testHasher: CredentialHasher = {
  validateCredentials(username: string, password: string) {
    if (username.trim().length < 3 || password.length < 8) {
      return { ok: false, error: "invalid_credentials" };
    }
    return { ok: true, username: username.trim() };
  },
  hashPassword(username: string, password: string, salt: string) {
    const hash = createHash("sha256")
      .update(`${username.toLowerCase()}:${salt}:${password}`)
      .digest("hex");
    return { ok: true, hash };
  },
  verifyPassword(username: string, password: string, salt: string, expectedHash: string) {
    const res = this.hashPassword(username, password, salt);
    return res.ok && res.hash === expectedHash;
  }
};

describe("Dev Account Bootstrap", () => {
  it("seeds hashed dev_warden idempotently without storing plaintext and signs in cleanly", () => {
    const memory = new MemoryStorage();
    const store = new LocalStorageAccountStore(memory);
    const auth = new AuthService(store, testHasher, () => "dev-salt-01");

    const seeded = ensureDevAccount(auth, store, localBuildCalculator, 1_700_000_000);
    assert.ok(seeded);
    assert.equal(seeded.username, DEV_ACCOUNT_USERNAME);
    assert.equal(seeded.activeCampaigns.length, 3);
    assert.equal(seeded.runHistory.length, 1);
    assert.equal(seeded.milestones.customClassUnlocked, true);
    assert.equal(seeded.milestones.devUnlockCustomClass, true);
    assert.equal(store.getActiveSessionUsername(), null);

    const rawStorage = memory.getItem("eunioa:accounts:v1") ?? "";
    assert.equal(rawStorage.includes(DEV_ACCOUNT_PASSWORD), false);

    seeded.activeCampaigns[0].level = 9;
    store.saveAccount(seeded);
    const secondCall = ensureDevAccount(auth, store, localBuildCalculator, 1_700_000_500);
    assert.equal(secondCall?.activeCampaigns[0].level, 9);

    const signedIn = signInAsDevAccount(auth, store, localBuildCalculator);
    assert.ok(signedIn);
    assert.equal(signedIn.username, DEV_ACCOUNT_USERNAME);
    assert.equal(store.getActiveSessionUsername(), DEV_ACCOUNT_USERNAME);
  });
});
