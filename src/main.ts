import "./styles/main.css";
import { initialAppScreen, transitionAppScreen, type AppScreen } from "./app/stateMachine.ts";
import { SfxPlayer } from "./audio/sfx.ts";
import { ensureDevAccount, signInAsDevAccount } from "./auth/devAccount.ts";
import { AuthService } from "./auth/service.ts";
import { LocalStorageAccountStore } from "./auth/storage.ts";
import type { CampaignSlotRecord } from "./auth/types.ts";
import { CampaignManager } from "./campaign/manager.ts";
import { isCustomClassUnlocked, localBuildCalculator } from "./campaign/roster.ts";
import { mountCampaignHub } from "./ui/campaignHub.ts";
import { mountLandingPage } from "./ui/landing.ts";
import { mountRunSummary } from "./ui/runSummary.ts";
import { runScreenTransition } from "./ui/transitions.ts";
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
  const sfx = new SfxPlayer(window.localStorage);
  let wasmStatus = "Engine Offline";
  let wasmReady = false;
  let hasher: CredentialHasher = fallbackHasher;
  let calculator: BuildCalculator = localBuildCalculator;
  let worldGenerator: WorldGenerator = localWorldGenerator;
  let combatOracle: CombatOracle = localCombatOracle;
  let activeCleanup: (() => void) | null = null;

  try {
    const bridge = await loadWasmBridge();
    hasher = bridge;
    calculator = bridge;
    worldGenerator = bridge;
    combatOracle = bridge;
    wasmReady = true;
    wasmStatus = "Realm Engine Ready";
  } catch (err) {
    wasmStatus = err instanceof Error ? err.message : "WASM initialization failed";
  }

  const authService = new AuthService(store, hasher);
  const campaignManager = new CampaignManager(authService, calculator);

  if (wasmReady) {
    ensureDevAccount(authService, store, calculator);
  }

  let screen: AppScreen = initialAppScreen(authService.getCurrentAccount() !== null);

  let isInitialMount = true;

  const mountCurrentScreen = (): void => {
    if (activeCleanup) {
      activeCleanup();
      activeCleanup = null;
    }

    const activeAccount = authService.getCurrentAccount();
    if (!activeAccount) {
      screen = { kind: "landing" };
      activeCleanup = mountLandingPage(root, {
        wasmStatus,
        wasmReady,
        authService,
        worldGenerator,
        localAccountCount: store.listUsernames().length,
        onAuthenticated: () => {
          screen = transitionAppScreen(screen, { type: "AUTHENTICATED" });
          renderApp();
        },
        onUseDevAccount: () => {
          const dev = signInAsDevAccount(authService, store, calculator);
          if (dev) {
            screen = transitionAppScreen(screen, { type: "AUTHENTICATED" });
            renderApp();
          }
        }
      });
      return;
    }

    if (screen.kind === "summary") {
      mountRunSummary(root, {
        account: screen.summary.account,
        finalSlot: screen.summary.finalSlot,
        archivedRun: screen.summary.archivedRun,
        reason: screen.summary.reason,
        newlyUnlockedCustomClass: screen.summary.newlyUnlockedCustomClass,
        onReturnToHub: () => {
          screen = transitionAppScreen(screen, { type: "RETURN_FROM_SUMMARY" });
          renderApp();
        }
      });
      return;
    }

    if (screen.kind === "world") {
      const targetSlotId = screen.slotId;
      const slot = activeAccount.activeCampaigns.find((s) => s.slotId === targetSlotId);
      if (slot) {
        activeCleanup = mountWorldExplorer(root, {
          account: activeAccount,
          slot,
          manager: campaignManager,
          worldGenerator,
          combatOracle,
          sfx,
          onAccountChanged: () => {},
          onRunFinished: (latestAccount, finalSlot, outcome, reason) => {
            const wasUnlocked = isCustomClassUnlocked(latestAccount.milestones);
            const saved = campaignManager.saveCampaignProgress(latestAccount, finalSlot);
            const accountToArchive = saved.ok ? saved.account : latestAccount;
            const archived = campaignManager.archiveCampaign(
              accountToArchive,
              finalSlot.slotId,
              outcome
            );
            if (archived.ok) {
              const nowUnlocked = isCustomClassUnlocked(archived.account.milestones);
              screen = transitionAppScreen(screen, {
                type: "FINISH_RUN",
                summary: {
                  account: archived.account,
                  finalSlot,
                  archivedRun: archived.data,
                  reason,
                  newlyUnlockedCustomClass: !wasUnlocked && nowUnlocked
                }
              });
            } else {
              screen = transitionAppScreen(screen, { type: "EXIT_TO_HUB" });
            }
            renderApp();
          },
          onExitToHub: () => {
            screen = transitionAppScreen(screen, { type: "EXIT_TO_HUB" });
            renderApp();
          }
        });
        return;
      }
      screen = { kind: "hub" };
    }

    mountCampaignHub(root, {
      account: activeAccount,
      wasmStatus,
      manager: campaignManager,
      calculator,
      onAccountChanged: () => {},
      onLaunchCampaign: (slot: CampaignSlotRecord) => {
        screen = transitionAppScreen(screen, { type: "LAUNCH_CAMPAIGN", slotId: slot.slotId });
        renderApp();
      },
      onSignOut: () => {
        authService.signOut();
        screen = transitionAppScreen(screen, { type: "SIGN_OUT" });
        renderApp();
      }
    });
  };

  const renderApp = (): void => {
    if (isInitialMount) {
      isInitialMount = false;
      mountCurrentScreen();
      return;
    }
    runScreenTransition(root, mountCurrentScreen);
  };

  renderApp();

  if (import.meta.env.PROD && "serviceWorker" in navigator) {
    void navigator.serviceWorker.register("/sw.js").catch(() => {});
  }
}

void bootstrap();
