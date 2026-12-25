import type { CustomClassSpec } from "./types.ts";
import type { AuthService } from "./service.ts";
import type { AccountRecord, AccountStore } from "./types.ts";
import type { BuildCalculator } from "../wasm/bridge.ts";

export const DEV_ACCOUNT_USERNAME = "dev_warden";
export const DEV_ACCOUNT_PASSWORD = "EunioaDev#2026";

const DEV_CUSTOM_CLASS: CustomClassSpec = {
  name: "Ironbound",
  vitality: 3,
  endurance: 2,
  guard: 2,
  might: 2,
  agility: 0,
  critSetup: 1,
  primarySkill: "stagger_cleave",
  tacticalSkill: "shield_guard"
};

export function ensureDevAccount(
  authService: AuthService,
  store: AccountStore,
  calculator: BuildCalculator,
  nowMs = Date.now()
): AccountRecord | null {
  const existing = store.getAccount(DEV_ACCOUNT_USERNAME);
  if (existing) {
    return existing;
  }

  const previousSession = store.getActiveSessionUsername();
  const created = authService.register({
    username: DEV_ACCOUNT_USERNAME,
    password: DEV_ACCOUNT_PASSWORD,
    confirmPassword: DEV_ACCOUNT_PASSWORD,
    acknowledgedUnrecoverable: true,
    nowMs: nowMs - 86_400_000
  });
  if (!created.ok) {
    return null;
  }

  const wardenStats = calculator.computeBuildStats("race_human", "class_warden", null);
  const bladeStats = calculator.computeBuildStats("race_elf", "class_shadowblade", null);
  const customStats = calculator.computeBuildStats("race_dwarf", "class_custom", DEV_CUSTOM_CLASS);

  if (!wardenStats.ok || !bladeStats.ok || !customStats.ok) {
    return created.account;
  }

  const seeded: AccountRecord = {
    ...created.account,
    milestones: {
      customClassUnlocked: true,
      devUnlockCustomClass: true,
      bossesDefeated: ["boss_theodore"],
      totalRunsCompleted: 1,
      totalRunsAttempted: 4
    },
    activeCampaigns: [
      {
        slotId: "slot_dev_citadel_vanguard",
        campaignName: "Citadel Vanguard",
        seed: 104201,
        biome: "biome_ashen_citadel",
        startingBiome: "biome_ashen_citadel",
        position: { x: 37, y: 7 },
        raceId: "race_human",
        classId: "class_warden",
        customClass: null,
        companions: [
          {
            companionId: "companion_oathbound_knight",
            name: "Oathbound Knight",
            hp: 90,
            maxHp: 90,
            attack: 13
          }
        ],
        stats: {
          ...wardenStats.stats,
          maxHp: wardenStats.stats.maxHp + 20,
          hp: wardenStats.stats.maxHp + 20,
          maxStamina: wardenStats.stats.maxStamina + 10,
          stamina: wardenStats.stats.maxStamina + 10,
          attack: wardenStats.stats.attack + 4,
          armor: wardenStats.stats.armor + 2
        },
        level: 3,
        exp: 120,
        difficulty: "oathsworn",
        bossesDefeated: [],
        visitedPois: [],
        exploredTiles: [],
        createdAtMs: nowMs - 7_200_000,
        updatedAtMs: nowMs - 900_000
      },
      {
        slotId: "slot_dev_glade_shadow",
        campaignName: "Glade Shadow",
        seed: 204202,
        biome: "biome_whispering_glade",
        startingBiome: "biome_whispering_glade",
        position: { x: 7, y: 7 },
        raceId: "race_elf",
        classId: "class_shadowblade",
        customClass: null,
        companions: [],
        stats: {
          ...bladeStats.stats,
          maxHp: bladeStats.stats.maxHp + 10,
          hp: bladeStats.stats.maxHp + 10,
          attack: bladeStats.stats.attack + 2
        },
        level: 2,
        exp: 45,
        difficulty: "oathsworn",
        bossesDefeated: [],
        visitedPois: [],
        exploredTiles: [],
        createdAtMs: nowMs - 5_400_000,
        updatedAtMs: nowMs - 1_800_000
      },
      {
        slotId: "slot_dev_forge_custom",
        campaignName: "Forge Custom Oath",
        seed: 304203,
        biome: "biome_sunken_forge",
        startingBiome: "biome_sunken_forge",
        position: { x: 7, y: 7 },
        raceId: "race_dwarf",
        classId: "class_custom",
        customClass: DEV_CUSTOM_CLASS,
        companions: [],
        stats: {
          ...customStats.stats,
          maxHp: customStats.stats.maxHp + 30,
          hp: customStats.stats.maxHp + 30,
          attack: customStats.stats.attack + 6,
          armor: customStats.stats.armor + 3
        },
        level: 4,
        exp: 180,
        difficulty: "calamity",
        bossesDefeated: ["boss_theodore"],
        visitedPois: [],
        exploredTiles: [],
        createdAtMs: nowMs - 3_600_000,
        updatedAtMs: nowMs - 2_700_000
      }
    ],
    runHistory: [
      {
        runId: "run_dev_first_reckoning",
        campaignName: "First Reckoning",
        seed: 99001,
        raceId: "race_human",
        classId: "class_warden",
        classLabel: "Warden",
        difficulty: "oathsworn",
        outcome: "victory",
        bossesDefeated: ["boss_theodore"],
        finalLevel: 5,
        endedAtMs: nowMs - 43_200_000
      }
    ]
  };

  store.saveAccount(seeded);
  if (previousSession) {
    store.setActiveSessionUsername(previousSession);
  } else {
    store.clearSession();
  }
  return seeded;
}

export function signInAsDevAccount(
  authService: AuthService,
  store: AccountStore,
  calculator: BuildCalculator
): AccountRecord | null {
  ensureDevAccount(authService, store, calculator);
  const res = authService.signIn(DEV_ACCOUNT_USERNAME, DEV_ACCOUNT_PASSWORD);
  return res.ok ? res.account : null;
}
