import "./styles/main.css";
import { AuthService } from "./auth/service.ts";
import { LocalStorageAccountStore } from "./auth/storage.ts";
import type { CampaignSlotRecord } from "./auth/types.ts";
import { CampaignManager } from "./campaign/manager.ts";
import { localBuildCalculator } from "./campaign/roster.ts";
import { mountCampaignHub } from "./ui/campaignHub.ts";
import { mountLandingPage } from "./ui/landing.ts";
import { mountWorldExplorer } from "./ui/worldExplorer.ts";
import {
  loadWasmBridge,
  type BuildCalculator,
  type CombatOracle,
  type CredentialHasher,
  type WorldGenerator
} from "./wasm/bridge.ts";
import { localCombatOracle } from "./world/combatOracle.ts";
import { localWorldGenerator } from "./world/engine.ts";

const fallbackHasher: CredentialHasher = {
  validateCredentials() {
    return { ok: false, error: "wasm_unavailable" };
  },
  hashPassword() {
    return { ok: false, error: "wasm_unavailable" };
  },
  verifyPassword() {
    return false;
  }
};

async function bootstrap(): Promise<void> {
  const root = document.getElementById("app");
  if (!root) {
    return;
  }

  const store = new LocalStorageAccountStore(window.localStorage);
  let wasmStatus = "WASM Offline";
  let wasmReady = false;
  let hasher: CredentialHasher = fallbackHasher;
  let calculator: BuildCalculator = localBuildCalculator;
  let worldGenerator: WorldGenerator = localWorldGenerator;
  let combatOracle: CombatOracle = localCombatOracle;
  let activeCleanup: (() => void) | null = null;
  let activeSlotId: string | null = null;

  try {
    const bridge = await loadWasmBridge();
    hasher = bridge;
    calculator = bridge;
    worldGenerator = bridge;
    combatOracle = bridge;
    wasmReady = true;
    wasmStatus = `WASM v${bridge.engineInfo.version} · ${bridge.engineInfo.assetCount} Assets`;
  } catch (err) {
    wasmStatus = err instanceof Error ? err.message : "WASM initialization failed";
  }

  const authService = new AuthService(store, hasher);
  const campaignManager = new CampaignManager(authService, calculator);

  const renderApp = (): void => {
    if (activeCleanup) {
      activeCleanup();
      activeCleanup = null;
    }

    const activeAccount = authService.getCurrentAccount();
    if (!activeAccount) {
      activeSlotId = null;
      mountLandingPage(root, {
        wasmStatus,
        wasmReady,
        authService,
        localAccountCount: store.listUsernames().length,
        onAuthenticated: () => {
          renderApp();
        }
      });
      return;
    }

    if (activeSlotId) {
      const slot = activeAccount.activeCampaigns.find((s) => s.slotId === activeSlotId);
      if (slot) {
        activeCleanup = mountWorldExplorer(root, {
          account: activeAccount,
          slot,
          manager: campaignManager,
          worldGenerator,
          combatOracle,
          onAccountChanged: () => {},
          onExitToHub: () => {
            activeSlotId = null;
            renderApp();
          }
        });
        return;
      }
      activeSlotId = null;
    }

    mountCampaignHub(root, {
      account: activeAccount,
      wasmStatus,
      manager: campaignManager,
      calculator,
      onAccountChanged: () => {},
      onLaunchCampaign: (slot: CampaignSlotRecord) => {
        activeSlotId = slot.slotId;
        renderApp();
      },
      onSignOut: () => {
        activeSlotId = null;
        authService.signOut();
        renderApp();
      }
    });
  };

  renderApp();
}

void bootstrap();
