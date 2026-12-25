import { getAsset, getAssetsByCategory, renderPlaceholderSvg } from "../assets/manifest.ts";
import { DEV_ACCOUNT_PASSWORD, DEV_ACCOUNT_USERNAME } from "../auth/devAccount.ts";
import type { AuthService } from "../auth/service.ts";
import type { AccountRecord } from "../auth/types.ts";
import { escapeHtml } from "../utils/sanitize.ts";
import { PLAYABLE_RACES } from "./races.ts";

export interface LandingPageProps {
  wasmStatus: string;
  wasmReady: boolean;
  authService: AuthService;
  localAccountCount: number;
  onAuthenticated: (account: AccountRecord) => void;
  onUseDevAccount: () => void;
}

type AuthTab = "signin" | "register";

export function mountLandingPage(container: HTMLElement, props: LandingPageProps): void {
  let activeTab: AuthTab = props.localAccountCount > 0 ? "signin" : "register";
  let errorMessage = "";
  let usernameDraft = "";

  const warningAsset = getAsset("ui_warning_unrecoverable");
  const warningSvg = warningAsset ? renderPlaceholderSvg(warningAsset, 28) : "";
  const diceAssets = getAssetsByCategory("dice");
  const bossAssets = getAssetsByCategory("boss");

  const render = (): void => {
    container.innerHTML = `
      <div class="min-h-screen bg-[radial-gradient(ellipse_at_top,_rgba(124,58,237,0.14),_transparent_55%),radial-gradient(ellipse_at_bottom_right,_rgba(194,65,12,0.12),_transparent_50%)] bg-zinc-950 text-zinc-100">
        <a
          href="#auth-portal"
          class="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-amber-400 focus:px-3 focus:py-2 focus:text-xs focus:font-bold focus:text-zinc-950"
        >
          Skip to sign in
        </a>

        <header class="border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur">
          <div class="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
            <div class="flex items-center gap-3">
              <div class="flex h-9 w-9 items-center justify-center rounded-lg border border-amber-500/40 bg-amber-950/40 font-serif text-lg font-bold text-amber-300" aria-hidden="true">E</div>
              <div>
                <div class="font-serif text-base font-bold tracking-wider uppercase text-zinc-100">Eunioa</div>
                <div class="text-[11px] text-zinc-400">Rust WebAssembly open-exploration roguelike</div>
              </div>
            </div>
            <div class="flex items-center gap-2">
              <span
                role="status"
                class="hidden items-center gap-1.5 rounded-full border ${
                  props.wasmReady
                    ? "border-emerald-500/40 bg-emerald-950/50 text-emerald-300"
                    : "border-rose-500/40 bg-rose-950/50 text-rose-300"
                } px-2.5 py-1 text-[11px] font-medium sm:inline-flex"
              >
                <span class="h-1.5 w-1.5 rounded-full ${props.wasmReady ? "bg-emerald-400" : "bg-rose-400"}"></span>
                ${escapeHtml(props.wasmStatus)}
              </span>
              <a
                href="#auth-portal"
                class="rounded-lg border border-amber-500/50 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25 active:scale-[0.98]"
              >
                Enter archive
              </a>
            </div>
          </div>
        </header>

        <main class="mx-auto flex max-w-6xl flex-col gap-12 px-4 py-8 sm:px-6 sm:py-12">
          <section class="grid grid-cols-1 items-start gap-8 lg:grid-cols-12" aria-labelledby="hero-heading">
            <div class="flex flex-col gap-6 lg:col-span-7">
              <div class="inline-flex w-fit items-center gap-2 rounded-full border border-amber-500/30 bg-amber-950/30 px-3 py-1 text-xs font-medium tracking-wide text-amber-300">
                Real-time open exploration, never turn-based
              </div>
              <div class="space-y-4">
                <h1 id="hero-heading" class="font-serif text-4xl font-bold leading-tight tracking-tight text-zinc-50 sm:text-5xl">
                  Where strategy is iron and chance is reserved for prophecy.
                </h1>
                <p class="max-w-2xl text-base leading-relaxed text-zinc-300">
                  Explore four interconnected dark-fantasy biomes at a deliberate pace. Manage stamina,
                  aggro ranges, flanking angles, and cooldowns deterministically. Dice roll only when fate turns.
                </p>
              </div>

              <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div class="rounded-xl border border-zinc-800/90 bg-zinc-900/65 p-4 transition hover:border-zinc-700">
                  <div class="text-xs font-semibold uppercase tracking-wider text-amber-300">Deterministic combat</div>
                  <p class="mt-1.5 text-sm text-zinc-400">
                    Movement, strikes, guards, stamina, and cooldowns follow stats, positioning, and timing.
                  </p>
                </div>
                <div class="rounded-xl border border-zinc-800/90 bg-zinc-900/65 p-4 transition hover:border-zinc-700">
                  <div class="text-xs font-semibold uppercase tracking-wider text-violet-300">Targeted dice triggers</div>
                  <p class="mt-1.5 text-sm text-zinc-400">
                    Roll <span class="font-mono text-zinc-200">d20/d12/d8/d6</span> only on True Crits, Companion Contracts, Fate Breaches, Relics, and Last Stand.
                  </p>
                </div>
                <div class="rounded-xl border border-zinc-800/90 bg-zinc-900/65 p-4 transition hover:border-zinc-700">
                  <div class="text-xs font-semibold uppercase tracking-wider text-emerald-300">Five active campaigns</div>
                  <p class="mt-1.5 text-sm text-zinc-400">
                    Keep five seeded campaigns active per account while completed and fallen runs archive into Run History.
                  </p>
                </div>
                <div class="rounded-xl border border-zinc-800/90 bg-zinc-900/65 p-4 transition hover:border-zinc-700">
                  <div class="text-xs font-semibold uppercase tracking-wider text-sky-300">Desktop and mobile controls</div>
                  <p class="mt-1.5 text-sm text-zinc-400">
                    Play with <span class="font-mono text-zinc-200">WASD</span>, click-to-strike, and hotkeys on desktop, or the virtual joystick on mobile.
                  </p>
                </div>
              </div>

              <div class="flex flex-wrap items-center gap-3 rounded-xl border border-zinc-800/80 bg-zinc-900/45 p-3.5">
                <span class="text-xs font-semibold uppercase tracking-wider text-zinc-400">Fate dice:</span>
                <div class="flex flex-wrap items-center gap-2.5">
                  ${diceAssets
                    .map(
                      (die) => `
                    <div class="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950/80 px-2.5 py-1.5">
                      ${renderPlaceholderSvg(die, 24)}
                      <span class="text-xs font-medium text-zinc-200">${escapeHtml(die.label)}</span>
                    </div>`
                    )
                    .join("")}
                </div>
              </div>
            </div>

            <div id="auth-portal" class="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-5 shadow-2xl shadow-black/60 sm:p-6 lg:col-span-5">
              <div class="grid grid-cols-2 gap-1.5 rounded-xl bg-zinc-950 p-1" role="tablist" aria-label="Account authentication mode">
                <button
                  type="button"
                  role="tab"
                  aria-selected="${activeTab === "signin"}"
                  data-auth-tab="signin"
                  class="rounded-lg px-3 py-2 text-sm font-semibold transition ${
                    activeTab === "signin"
                      ? "bg-amber-500/20 text-amber-200 ring-1 ring-amber-500/40"
                      : "text-zinc-400 hover:text-zinc-200"
                  }"
                >
                  Sign in
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected="${activeTab === "register"}"
                  data-auth-tab="register"
                  class="rounded-lg px-3 py-2 text-sm font-semibold transition ${
                    activeTab === "register"
                      ? "bg-amber-500/20 text-amber-200 ring-1 ring-amber-500/40"
                      : "text-zinc-400 hover:text-zinc-200"
                  }"
                >
                  Create account
                </button>
              </div>

              <div class="mt-4 flex items-start gap-3 rounded-xl border border-rose-500/40 bg-rose-950/35 p-3.5 text-xs leading-relaxed text-rose-100">
                ${warningSvg}
                <div>
                  <div class="font-semibold uppercase tracking-wider text-rose-300">No email, no recovery</div>
                  <p class="mt-0.5 text-rose-200/90">
                    Accounts use <strong>Username + Password only</strong>. Lost credentials are <strong>permanently unrecoverable</strong>.
                  </p>
                </div>
              </div>

              <form id="auth-form" class="mt-5 space-y-4" novalidate>
                <div>
                  <label for="auth-username" class="block text-xs font-semibold uppercase tracking-wider text-zinc-300">
                    Username
                  </label>
                  <input
                    id="auth-username"
                    name="username"
                    type="text"
                    required
                    minlength="3"
                    maxlength="24"
                    autocomplete="username"
                    value="${escapeHtml(usernameDraft)}"
                    placeholder="e.g. Warden_Arden"
                    class="mt-1.5 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 transition focus:border-amber-400"
                  />
                </div>

                <div>
                  <label for="auth-password" class="block text-xs font-semibold uppercase tracking-wider text-zinc-300">
                    Password
                  </label>
                  <input
                    id="auth-password"
                    name="password"
                    type="password"
                    required
                    minlength="8"
                    maxlength="128"
                    autocomplete="${activeTab === "signin" ? "current-password" : "new-password"}"
                    placeholder="Minimum 8 characters"
                    class="mt-1.5 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 transition focus:border-amber-400"
                  />
                </div>

                ${
                  activeTab === "register"
                    ? `
                  <div>
                    <label for="auth-confirm-password" class="block text-xs font-semibold uppercase tracking-wider text-zinc-300">
                      Confirm password
                    </label>
                    <input
                      id="auth-confirm-password"
                      name="confirmPassword"
                      type="password"
                      required
                      minlength="8"
                      maxlength="128"
                      autocomplete="new-password"
                      placeholder="Re-enter your password"
                      class="mt-1.5 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 transition focus:border-amber-400"
                    />
                  </div>
                  <label class="flex cursor-pointer items-start gap-2.5 rounded-lg border border-zinc-800 bg-zinc-950/70 p-3 text-xs text-zinc-300">
                    <input
                      id="auth-ack-unrecoverable"
                      name="acknowledgedUnrecoverable"
                      type="checkbox"
                      class="mt-0.5 h-4 w-4 rounded border-zinc-600 bg-zinc-900 accent-amber-500"
                    />
                    <span>
                      I understand Eunioa stores only a local salted hash with no email or reset flow, and lost credentials cannot be recovered.
                    </span>
                  </label>`
                    : ""
                }

                ${
                  errorMessage
                    ? `<div role="alert" aria-live="assertive" class="rounded-lg border border-rose-500/50 bg-rose-950/60 px-3.5 py-2.5 text-xs font-medium text-rose-200">${escapeHtml(errorMessage)}</div>`
                    : ""
                }

                <button
                  type="submit"
                  ${props.wasmReady ? "" : "disabled"}
                  class="w-full rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-bold text-zinc-950 transition hover:bg-amber-400 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  ${activeTab === "signin" ? "Sign in to campaign archive" : "Create local account"}
                </button>

                <div class="flex items-center justify-between text-[11px] text-zinc-500">
                  <span>Salted SHA-256 WASM hash</span>
                  <span>${props.localAccountCount} local ${props.localAccountCount === 1 ? "account" : "accounts"}</span>
                </div>
              </form>

              <div class="mt-5 border-t border-zinc-800 pt-4">
                <div class="flex flex-col gap-2 rounded-xl border border-amber-500/30 bg-amber-950/20 p-3.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-bold uppercase tracking-wider text-amber-300">Dev test account</span>
                    <span class="font-mono text-[11px] text-zinc-300">${escapeHtml(DEV_ACCOUNT_USERNAME)} / ${escapeHtml(DEV_ACCOUNT_PASSWORD)}</span>
                  </div>
                  <p class="text-[11px] text-zinc-400">
                    Pre-seeded with 3 active campaigns (Boss Gate, Shrines, unlocked Custom Class) and 1 archived run.
                  </p>
                  <button
                    id="dev-quick-signin-btn"
                    type="button"
                    ${props.wasmReady ? "" : "disabled"}
                    class="mt-1 w-full rounded-lg border border-amber-400/60 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25 active:scale-[0.99] disabled:opacity-50"
                  >
                    Sign in as dev account
                  </button>
                </div>
              </div>
            </div>
          </section>

          <section class="space-y-4" aria-labelledby="races-heading">
            <div class="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p class="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">Lineages</p>
                <h2 id="races-heading" class="font-serif text-2xl font-bold text-zinc-100">Four playable races</h2>
              </div>
              <p class="text-xs text-zinc-400">Wired through assets/manifest.json for zero-code sprite drop-in.</p>
            </div>

            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              ${PLAYABLE_RACES.map((race) => {
                const entry = getAsset(race.assetId);
                const svg = entry ? renderPlaceholderSvg(entry, 52) : "";
                return `
                  <article class="flex flex-col gap-3 rounded-xl border bg-zinc-900/65 p-4 transition ${race.accentClass}">
                    <div class="flex items-center gap-3">
                      ${svg}
                      <div>
                        <h3 class="text-base font-bold text-zinc-100">${escapeHtml(race.name)}</h3>
                        <p class="text-xs font-medium text-amber-300/90">${escapeHtml(race.epithet)}</p>
                      </div>
                    </div>
                    <p class="text-xs leading-relaxed text-zinc-400">${escapeHtml(race.summary)}</p>
                    <div class="mt-auto flex flex-wrap gap-1.5 pt-1">
                      ${race.traits
                        .map(
                          (trait) =>
                            `<span class="rounded-md border border-zinc-800 bg-zinc-950/80 px-2 py-0.5 text-[11px] text-zinc-300">${escapeHtml(trait)}</span>`
                        )
                        .join("")}
                    </div>
                  </article>`;
              }).join("")}
            </div>
          </section>

          <section class="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5 sm:p-6" aria-labelledby="bosses-heading">
            <div class="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p class="text-xs font-semibold uppercase tracking-[0.2em] text-rose-400">The four calamities</p>
                <h2 id="bosses-heading" class="font-serif text-xl font-bold text-zinc-100">Rulers of the fractured biomes</h2>
              </div>
              <span class="text-xs text-zinc-400">One sovereign per lineage guards its biome sanctum.</span>
            </div>
            <div class="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              ${bossAssets
                .map(
                  (boss) => `
                <div class="flex items-center gap-3 rounded-xl border border-zinc-800/90 bg-zinc-950/75 p-3">
                  ${renderPlaceholderSvg(boss, 42)}
                  <div class="min-w-0">
                    <div class="truncate text-xs font-bold text-zinc-100">${escapeHtml(boss.label)}</div>
                    <div class="text-[11px] text-zinc-500">${boss.frameWidth}x${boss.frameHeight} boss sprite</div>
                  </div>
                </div>`
                )
                .join("")}
            </div>
          </section>
        </main>
      </div>
    `;

    container.querySelectorAll<HTMLButtonElement>("[data-auth-tab]").forEach((button) => {
      button.addEventListener("click", () => {
        const nextTab = button.dataset.authTab as AuthTab | undefined;
        if (nextTab && nextTab !== activeTab) {
          activeTab = nextTab;
          errorMessage = "";
          render();
        }
      });
    });

    container.querySelector<HTMLButtonElement>("#dev-quick-signin-btn")?.addEventListener("click", () => {
      props.onUseDevAccount();
    });

    const form = container.querySelector<HTMLFormElement>("#auth-form");
    form?.addEventListener("submit", (event) => {
      event.preventDefault();
      const formData = new FormData(form);
      const username = String(formData.get("username") ?? "");
      const password = String(formData.get("password") ?? "");
      usernameDraft = username;

      if (activeTab === "signin") {
        const result = props.authService.signIn(username, password);
        if (!result.ok) {
          errorMessage = result.message;
          render();
          return;
        }
        props.onAuthenticated(result.account);
        return;
      }

      const confirmPassword = String(formData.get("confirmPassword") ?? "");
      const acknowledgedUnrecoverable = formData.get("acknowledgedUnrecoverable") === "on";
      const result = props.authService.register({
        username,
        password,
        confirmPassword,
        acknowledgedUnrecoverable
      });
      if (!result.ok) {
        errorMessage = result.message;
        render();
        return;
      }
      props.onAuthenticated(result.account);
    });
  };

  render();
}
