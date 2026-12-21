import "./styles/main.css";
import { AuthService } from "./auth/service.ts";
import { LocalStorageAccountStore } from "./auth/storage.ts";
import { CampaignManager } from "./campaign/manager.ts";
import { localBuildCalculator } from "./campaign/roster.ts";
import { mountCampaignHub } from "./ui/campaignHub.ts";
import { mountLandingPage } from "./ui/landing.ts";
import { loadWasmBridge, type BuildCalculator, type CredentialHasher } from "./wasm/bridge.ts";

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

  try {
    const bridge = await loadWasmBridge();
    hasher = bridge;
    calculator = bridge;
    wasmReady = true;
    wasmStatus = `WASM v${bridge.engineInfo.version} · ${bridge.engineInfo.assetCount} Assets`;
  } catch (err) {
    wasmStatus = err instanceof Error ? err.message : "WASM initialization failed";
  }

  const authService = new AuthService(store, hasher);
  const campaignManager = new CampaignManager(authService, calculator);

  const renderApp = (): void => {
    const activeAccount = authService.getCurrentAccount();
    if (activeAccount) {
      mountCampaignHub(root, {
        account: activeAccount,
        wasmStatus,
        manager: campaignManager,
        calculator,
        onAccountChanged: () => {},
        onSignOut: () => {
          authService.signOut();
          renderApp();
        }
      });
      return;
    }

    mountLandingPage(root, {
      wasmStatus,
      wasmReady,
      authService,
      localAccountCount: store.listUsernames().length,
      onAuthenticated: () => {
        renderApp();
      }
    });
  };

  renderApp();
}

void bootstrap();
