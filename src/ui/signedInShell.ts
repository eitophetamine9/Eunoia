import { getAsset, renderPlaceholderSvg } from "../assets/manifest.ts";
import type { AccountRecord } from "../auth/types.ts";

export interface SignedInShellProps {
  account: AccountRecord;
  wasmStatus: string;
  onSignOut: () => void;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function mountSignedInShell(container: HTMLElement, props: SignedInShellProps): void {
  const { account } = props;
  const crownAsset = getAsset("ui_crown_milestone");
  const slotAsset = getAsset("ui_lock_slot");
  const bossAsset = getAsset("ui_skull_boss");
  const warningAsset = getAsset("ui_warning_unrecoverable");

  const createdDate = new Date(account.createdAtMs).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric"
  });

  const customUnlocked =
    account.milestones.customClassUnlocked || account.milestones.devUnlockCustomClass;

  container.innerHTML = `
    <div class="min-h-screen bg-zinc-950 text-zinc-100">
      <header class="border-b border-zinc-800 bg-zinc-950/90 backdrop-blur">
        <div class="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div class="flex items-center gap-3">
            <div class="flex h-9 w-9 items-center justify-center rounded-lg border border-amber-500/40 bg-amber-950/40 font-serif text-lg font-bold text-amber-300">E</div>
            <div>
              <div class="text-sm font-bold tracking-wider uppercase text-zinc-100">Eunioa Archive</div>
              <div class="text-xs text-zinc-400">Signed in as <span class="font-semibold text-amber-300">${escapeHtml(account.username)}</span> &middot; Forged ${escapeHtml(createdDate)}</div>
            </div>
          </div>
          <div class="flex items-center gap-3">
            <span class="hidden text-xs text-zinc-500 sm:inline">${escapeHtml(props.wasmStatus)}</span>
            <button
              id="sign-out-btn"
              type="button"
              class="rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 py-1.5 text-xs font-semibold text-zinc-200 transition hover:border-rose-500/60 hover:text-rose-200"
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main class="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-8 sm:px-6">
        <section class="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div class="flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900/70 p-4">
            ${slotAsset ? renderPlaceholderSvg(slotAsset, 36) : ""}
            <div>
              <div class="text-xs uppercase tracking-wider text-zinc-400">Active Campaigns</div>
              <div class="text-xl font-bold text-zinc-100">${account.activeCampaigns.length} / 5</div>
            </div>
          </div>

          <div class="flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900/70 p-4">
            ${crownAsset ? renderPlaceholderSvg(crownAsset, 36) : ""}
            <div>
              <div class="text-xs uppercase tracking-wider text-zinc-400">Custom Class</div>
              <div class="text-xl font-bold ${customUnlocked ? "text-amber-300" : "text-zinc-300"}">
                ${customUnlocked ? "Unlocked" : "Locked"}
              </div>
            </div>
          </div>

          <div class="flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900/70 p-4">
            ${bossAsset ? renderPlaceholderSvg(bossAsset, 36) : ""}
            <div>
              <div class="text-xs uppercase tracking-wider text-zinc-400">Calamities Slain</div>
              <div class="text-xl font-bold text-zinc-100">${account.milestones.bossesDefeated.length} / 4</div>
            </div>
          </div>
        </section>

        <section class="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6">
          <p class="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">Authenticated Session Active</p>
          <h1 class="mt-2 font-serif text-2xl font-bold text-zinc-100">Welcome back, ${escapeHtml(account.username)}</h1>
          <p class="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-400">
            Your salted credentials, milestone state, campaign slots, and run history are persisted locally under this account.
            Section 3 will mount the 5-slot Campaign Select Hub, Race &amp; Class Roster, and Milestone-Locked Custom Class Builder here.
          </p>
          <div class="mt-5 flex items-start gap-2.5 rounded-xl border border-zinc-800 bg-zinc-950/70 p-3.5 text-xs text-zinc-400">
            ${warningAsset ? renderPlaceholderSvg(warningAsset, 22) : ""}
            <span>
              Reminder: this account uses no email or recovery service. Keep your username and password safe.
            </span>
          </div>
        </section>
      </main>
    </div>
  `;

  container.querySelector<HTMLButtonElement>("#sign-out-btn")?.addEventListener("click", () => {
    props.onSignOut();
  });
}
