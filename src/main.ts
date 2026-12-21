import "./styles/main.css";
import { AuthService } from "./auth/service.ts";
import { LocalStorageAccountStore } from "./auth/storage.ts";
import { mountLandingPage } from "./ui/landing.ts";
import { mountSignedInShell } from "./ui/signedInShell.ts";
import { loadWasmBridge, type CredentialHasher } from "./wasm/bridge.ts";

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

  try {
    const bridge = await loadWasmBridge();
    hasher = bridge;
    wasmReady = true;
    wasmStatus = `WASM v${bridge.engineInfo.version} · ${bridge.engineInfo.assetCount} Assets`;
  } catch (err) {
    wasmStatus = err instanceof Error ? err.message : "WASM initialization failed";
  }

  const authService = new AuthService(store, hasher);

  const renderApp = (): void => {
    const activeAccount = authService.getCurrentAccount();
    if (activeAccount) {
      mountSignedInShell(root, {
        account: activeAccount,
        wasmStatus,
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
