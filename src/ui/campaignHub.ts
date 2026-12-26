import { getAsset, renderPlaceholderSvg } from "../assets/manifest.ts";
import type { AccountRecord, CampaignSlotRecord } from "../auth/types.ts";
import type { CampaignManager } from "../campaign/manager.ts";
import {
  getBiomeName,
  getClassName,
  isCustomClassUnlocked,
  MAX_ACTIVE_CAMPAIGNS
} from "../campaign/roster.ts";
import { escapeHtml } from "../utils/sanitize.ts";
import type { BuildCalculator } from "../wasm/bridge.ts";
import { isTutorialDone, resetTutorialProgress } from "../world/tutorialQuest.ts";
import { mountCampaignCreator } from "./campaignCreator.ts";
import { BIOME_SCENES, getBiomeScene } from "./scenes.ts";
import { openTutorialOverlay } from "./tutorial.ts";

export interface CampaignHubProps {
  account: AccountRecord;
  wasmStatus: string;
  manager: CampaignManager;
  calculator: BuildCalculator;
  onAccountChanged: (nextAccount: AccountRecord) => void;
  onLaunchCampaign: (slot: CampaignSlotRecord) => void;
  onSignOut: () => void;
}

type HubTab = "campaigns" | "create" | "history" | "settings";

function formatTimestamp(ms: number): string {
  return new Date(ms).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

export function mountCampaignHub(container: HTMLElement, props: CampaignHubProps): void {
  let account = props.account;
  let activeTab: HubTab = "campaigns";
  let noticeMessage = "";

  const updateAccount = (next: AccountRecord): void => {
    account = next;
    props.onAccountChanged(next);
  };

  const renderCampaignsTab = (): string => {
    const slotsUsed = account.activeCampaigns.length;
    const isFull = slotsUsed >= MAX_ACTIVE_CAMPAIGNS;
    const emptySlotsCount = Math.max(0, MAX_ACTIVE_CAMPAIGNS - slotsUsed);

    return `
      <div class="space-y-6">
        <div class="flex flex-col gap-4 border-b border-[#262420] pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p class="font-mono text-[11px] uppercase tracking-[0.22em] text-[#c9963b]">Active journeys</p>
            <h2 class="mt-1 font-serif text-2xl font-bold text-[#ece3d1]">
              Campaign slots (${slotsUsed} / ${MAX_ACTIVE_CAMPAIGNS})
            </h2>
            <p class="mt-1 text-xs text-[#9e9687]">
              ${
                isFull
                  ? "All five slots are in use. Retire or remove a journey to begin a new one."
                  : "Continue an ongoing journey or begin a fresh adventure in any open slot."
              }
            </p>
          </div>
          <button
            id="hub-create-btn"
            type="button"
            ${isFull ? "disabled" : ""}
            class="shrink-0 border border-[#d9a441] bg-[#c9963b] px-5 py-2.5 text-xs font-bold uppercase tracking-[0.18em] text-[#08080a] transition hover:-translate-y-0.5 hover:bg-[#d8a74c] active:translate-y-0 disabled:cursor-not-allowed disabled:border-[#262420] disabled:bg-[#141311] disabled:text-[#665f54]"
          >
            ${isFull ? "Slots full (5/5)" : "New campaign"}
          </button>
        </div>

        ${
          noticeMessage
            ? `<div role="status" class="border-l-2 border-[#3d8b6e] bg-[#0d1914] px-4 py-3 text-xs text-[#b8e2cf]">${escapeHtml(noticeMessage)}</div>`
            : ""
        }

        <div class="space-y-4">
          ${account.activeCampaigns
            .map((slot) => {
              const raceAsset = getAsset(slot.raceId);
              const classAsset = getAsset(slot.classId);
              const scene = getBiomeScene(slot.biome);
              const hpPct = Math.round((slot.stats.hp / slot.stats.maxHp) * 100);
              const stPct = Math.round((slot.stats.stamina / slot.stats.maxStamina) * 100);

              return `
                <article class="group relative overflow-hidden border border-[#2d2a24] bg-[#0d0d10] transition hover:border-[#4a4133]">
                  <div class="grid grid-cols-1 lg:grid-cols-12">
                    <div class="relative h-28 overflow-hidden border-b border-[#262420] lg:col-span-3 lg:h-auto lg:border-r lg:border-b-0">
                      <img
                        src="${scene.thumbSrc}"
                        alt="${escapeHtml(scene.alt)}"
                        loading="lazy"
                        decoding="async"
                        class="h-full w-full object-cover brightness-[0.45] contrast-[1.1] saturate-[0.7] transition duration-500 group-hover:scale-[1.04]"
                      />
                      <div class="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0d0d10] via-transparent to-[#0d0d10]/40 lg:bg-gradient-to-r lg:from-transparent lg:to-[#0d0d10]"></div>
                      <div class="absolute bottom-2.5 left-3 font-mono text-[10px] uppercase tracking-[0.2em] text-[#d7ccb8]">
                        ${escapeHtml(getBiomeName(slot.biome))}
                      </div>
                    </div>

                    <div class="flex flex-col justify-between gap-4 p-4 sm:p-5 lg:col-span-9 lg:flex-row lg:items-center">
                      <div class="flex min-w-0 items-start gap-4">
                        <div class="flex shrink-0 flex-col items-center gap-1.5">
                          <div class="border border-[#3a342a] bg-[#08080a] p-1">
                            ${raceAsset ? renderPlaceholderSvg(raceAsset, 40) : ""}
                          </div>
                          ${classAsset ? renderPlaceholderSvg(classAsset, 22) : ""}
                        </div>

                        <div class="min-w-0 flex-1 space-y-2">
                          <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                            <h3 class="font-serif text-lg font-bold text-[#f3ecdd]">${escapeHtml(slot.campaignName)}</h3>
                            <span class="font-mono text-[10px] uppercase tracking-[0.18em] text-[#c9963b]">${escapeHtml(slot.difficulty)}</span>
                            <span class="font-mono text-[11px] text-[#726b5e]">Seed #${slot.seed}</span>
                          </div>

                          <div class="text-xs text-[#c8bfad]">
                            ${escapeHtml(raceAsset?.label ?? slot.raceId)} &middot; ${escapeHtml(getClassName(slot.classId, slot.customClass))} &middot; Level ${slot.level} (${slot.exp} EXP)
                          </div>

                          <div class="grid max-w-md grid-cols-2 gap-3 pt-0.5">
                            <div>
                              <div class="flex justify-between font-mono text-[10px] text-[#c98b8b]">
                                <span>HP</span>
                                <span>${slot.stats.hp}/${slot.stats.maxHp}</span>
                              </div>
                              <div class="mt-1 h-1 bg-[#1e1b18]">
                                <div class="h-full bg-[#a83232]" style="width: ${hpPct}%"></div>
                              </div>
                            </div>
                            <div>
                              <div class="flex justify-between font-mono text-[10px] text-[#d4b06a]">
                                <span>ST</span>
                                <span>${slot.stats.stamina}/${slot.stats.maxStamina}</span>
                              </div>
                              <div class="mt-1 h-1 bg-[#1e1b18]">
                                <div class="h-full bg-[#c9963b]" style="width: ${stPct}%"></div>
                              </div>
                            </div>
                          </div>

                          <div class="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-[#8d8577]">
                            <span>Pos (${slot.position.x}, ${slot.position.y})</span>
                            <span>Companions ${slot.companions.length}/2</span>
                            <span>Bosses ${slot.bossesDefeated.length}/4</span>
                            <span>Saved ${escapeHtml(formatTimestamp(slot.updatedAtMs))}</span>
                          </div>
                        </div>
                      </div>

                      <div class="flex shrink-0 flex-wrap items-center gap-2 lg:flex-col lg:items-stretch">
                        <button
                          type="button"
                          data-resume-slot="${slot.slotId}"
                          class="border border-[#d9a441] bg-[#c9963b] px-4 py-2 text-xs font-bold uppercase tracking-[0.18em] text-[#08080a] transition hover:-translate-y-0.5 hover:bg-[#d8a74c]"
                        >
                          Resume
                        </button>
                        <div class="flex gap-2">
                          <button
                            type="button"
                            data-abandon-slot="${slot.slotId}"
                            class="flex-1 border border-[#3a342a] bg-[#141311] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#c8bfad] transition hover:border-[#c9963b] hover:text-[#f0cf88]"
                          >
                            Abandon
                          </button>
                          <button
                            type="button"
                            data-delete-slot="${slot.slotId}"
                            class="flex-1 border border-[#4a2222] bg-[#180d0e] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#d98a8a] transition hover:border-[#9f2c2c] hover:text-[#f5b7b7]"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </article>`;
            })
            .join("")}

          ${Array.from({ length: emptySlotsCount })
            .map(
              (_, i) => `
              <div class="flex items-center justify-between border border-dashed border-[#262420] bg-[#0a0a0d] px-5 py-4 text-xs text-[#6f685c]">
                <span class="font-mono uppercase tracking-[0.18em]">Open slot ${slotsUsed + i + 1} of ${MAX_ACTIVE_CAMPAIGNS}</span>
                <button
                  type="button"
                  data-open-create="true"
                  class="font-semibold uppercase tracking-[0.16em] text-[#c9963b] transition hover:text-[#f0cf88]"
                >
                  + Begin journey
                </button>
              </div>`
            )
            .join("")}
        </div>
      </div>
    `;
  };

  const renderHistoryTab = (): string => {
    if (account.runHistory.length === 0) {
      return `
        <div class="border border-[#262420] bg-[#0d0d10] p-10 text-center">
          <p class="font-mono text-[11px] uppercase tracking-[0.22em] text-[#7c7568]">Archive empty</p>
          <h2 class="mt-2 font-serif text-2xl font-bold text-[#ece3d1]">No chronicles recorded yet</h2>
          <p class="mx-auto mt-2 max-w-md text-xs leading-relaxed text-[#8d8577]">
            Completed, fallen, and abandoned campaigns are sealed here in read-only history while freeing your active campaign slots.
          </p>
        </div>
      `;
    }

    return `
      <div class="space-y-5">
        <div class="border-b border-[#262420] pb-4">
          <p class="font-mono text-[11px] uppercase tracking-[0.22em] text-[#c9963b]">Completed journeys</p>
          <h2 class="mt-1 font-serif text-2xl font-bold text-[#ece3d1]">Past chronicles (${account.runHistory.length})</h2>
        </div>

        <div class="divide-y divide-[#22201c] border border-[#262420] bg-[#0d0d10]">
          ${account.runHistory
            .map((run) => {
              const raceAsset = getAsset(run.raceId);
              const sealStyle =
                run.outcome === "victory"
                  ? "border-[#c9963b]/60 bg-[#c9963b]/15 text-[#f0cf88]"
                  : run.outcome === "defeat"
                    ? "border-[#9f2c2c]/60 bg-[#1a0c0d] text-[#f39c9c]"
                    : "border-[#3a342a] bg-[#141311] text-[#a8a090]";
              return `
                <article class="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div class="flex items-center gap-4">
                    <div class="border border-[#2d2a24] bg-[#08080a] p-1">
                      ${raceAsset ? renderPlaceholderSvg(raceAsset, 36) : ""}
                    </div>
                    <div>
                      <div class="flex flex-wrap items-center gap-2.5">
                        <span class="font-serif text-base font-bold text-[#ece3d1]">${escapeHtml(run.campaignName)}</span>
                        <span class="border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${sealStyle}">${escapeHtml(run.outcome)}</span>
                        <span class="font-mono text-[11px] text-[#726b5e]">Seed #${run.seed}</span>
                      </div>
                      <div class="mt-1 text-xs text-[#9e9687]">
                        ${escapeHtml(raceAsset?.label ?? run.raceId)} &middot; ${escapeHtml(run.classLabel)} &middot; ${escapeHtml(run.difficulty)} &middot; Level ${run.finalLevel} &middot; Bosses ${run.bossesDefeated.length}/4
                      </div>
                    </div>
                  </div>
                  <div class="font-mono text-[11px] text-[#726b5e]">Recorded ${escapeHtml(formatTimestamp(run.endedAtMs))}</div>
                </article>`;
            })
            .join("")}
        </div>
      </div>
    `;
  };

  const renderSettingsTab = (): string => {
    const unlocked = isCustomClassUnlocked(account.milestones);
    const crownAsset = getAsset("ui_crown_milestone");

    return `
      <div class="space-y-8">
        <section class="border border-[#2d2a24] bg-[#0d0d10] p-6">
          <div class="flex flex-col gap-4 border-b border-[#262420] pb-5 sm:flex-row sm:items-start sm:justify-between">
            <div class="flex items-start gap-4">
              <div class="border border-[#3a342a] bg-[#08080a] p-1.5">
                ${crownAsset ? renderPlaceholderSvg(crownAsset, 36) : ""}
              </div>
              <div>
                <p class="font-mono text-[11px] uppercase tracking-[0.22em] text-[#c9963b]">Account milestones</p>
                <h2 class="mt-1 font-serif text-2xl font-bold text-[#ece3d1]">Custom Class Builder</h2>
                <p class="mt-1.5 max-w-xl text-xs leading-relaxed text-[#9e9687]">
                  Defeat at least <strong class="text-[#ece3d1]">1 Boss</strong> or complete <strong class="text-[#ece3d1]">1 Campaign Run</strong> on this account to permanently unlock the Custom Class Builder.
                </p>
              </div>
            </div>
            <span class="w-fit border px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider ${
              unlocked
                ? "border-[#c9963b]/60 bg-[#c9963b]/15 text-[#f0cf88]"
                : "border-[#332e26] bg-[#141311] text-[#8d8577]"
            }">
              ${unlocked ? "Unlocked" : "Locked"}
            </span>
          </div>

          <div class="mt-5 grid grid-cols-3 gap-4">
            <div class="border border-[#24221e] bg-[#0a0a0d] p-3.5">
              <div class="font-mono text-[10px] uppercase tracking-wider text-[#7c7568]">Bosses defeated</div>
              <div class="mt-1 font-mono text-xl font-bold text-[#ece3d1]">${account.milestones.bossesDefeated.length} / 4</div>
            </div>
            <div class="border border-[#24221e] bg-[#0a0a0d] p-3.5">
              <div class="font-mono text-[10px] uppercase tracking-wider text-[#7c7568]">Runs completed</div>
              <div class="mt-1 font-mono text-xl font-bold text-[#ece3d1]">${account.milestones.totalRunsCompleted}</div>
            </div>
            <div class="border border-[#24221e] bg-[#0a0a0d] p-3.5">
              <div class="font-mono text-[10px] uppercase tracking-wider text-[#7c7568]">Runs attempted</div>
              <div class="mt-1 font-mono text-xl font-bold text-[#ece3d1]">${account.milestones.totalRunsAttempted}</div>
            </div>
          </div>

          <div class="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
            ${BIOME_SCENES.map((scene) => {
              const bossAsset = getAsset(scene.bossId);
              const defeated = account.milestones.bossesDefeated.includes(scene.bossId);
              return `
                <div class="relative overflow-hidden border ${
                  defeated ? "border-[#3d8b6e]/60" : "border-[#262420]"
                } bg-[#0a0a0d]">
                  <img
                    src="${scene.thumbSrc}"
                    alt="${escapeHtml(scene.alt)}"
                    loading="lazy"
                    class="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20 saturate-50"
                  />
                  <div class="relative flex items-center justify-between gap-3 p-3.5">
                    <div class="flex items-center gap-3">
                      <div class="border border-[#332e26] bg-[#08080a] p-1">
                        ${bossAsset ? renderPlaceholderSvg(bossAsset, 30) : ""}
                      </div>
                      <div>
                        <div class="font-serif text-sm font-bold text-[#ece3d1]">${escapeHtml(scene.bossName)}</div>
                        <div class="font-mono text-[10px] uppercase tracking-wider text-[#8d8577]">${escapeHtml(scene.biomeName)}</div>
                      </div>
                    </div>
                    <span class="font-mono text-[10px] font-bold uppercase tracking-wider ${
                      defeated ? "text-[#6ee7b7]" : "text-[#726b5e]"
                    }">
                      ${defeated ? "Slain" : "Standing"}
                    </span>
                  </div>
                </div>`;
            }).join("")}
          </div>
        </section>

        <section class="border border-[#4a3e28] bg-[#12100c] p-6 space-y-5">
          <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p class="font-mono text-[10px] uppercase tracking-[0.22em] text-[#c9963b]">Early access option</p>
              <h3 class="mt-1 font-serif text-lg font-bold text-[#ece3d1]">Unlock Custom Class early</h3>
              <p class="mt-1 text-xs text-[#9e9687]">
                Skip the milestone requirement on this account so you can try the 10-point Custom Class Builder right away.
              </p>
            </div>
            <label class="inline-flex shrink-0 cursor-pointer items-center gap-3 border border-[#3a342a] bg-[#08080a] px-4 py-2.5">
              <input
                id="dev-custom-class-toggle"
                type="checkbox"
                ${account.milestones.devUnlockCustomClass ? "checked" : ""}
                class="h-4 w-4 accent-[#c9963b]"
              />
              <span class="font-mono text-xs font-bold uppercase tracking-wider text-[#ece3d1]">
                ${account.milestones.devUnlockCustomClass ? "Unlocked" : "Default"}
              </span>
            </label>
          </div>

          <div class="flex flex-col gap-4 border-t border-[#2d271c] pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p class="font-mono text-[10px] uppercase tracking-[0.22em] text-[#c9963b]">In-game onboarding</p>
              <h3 class="mt-1 font-serif text-lg font-bold text-[#ece3d1]">Guided 5-step world tutorial</h3>
              <p class="mt-1 text-xs text-[#9e9687]">
                ${
                  isTutorialDone(typeof window !== "undefined" ? window.localStorage : null, account.username)
                    ? "Completed or skipped on this account. Reset to replay the interactive tutorial next time you enter a world."
                    : "Active on your next world entry — guides you through movement, Dash & Guard, dialogue, combat, and campfires."
                }
              </p>
            </div>
            <button
              id="reset-tutorial-btn"
              type="button"
              class="shrink-0 border border-[#3a342a] bg-[#08080a] px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider text-[#f0cf88] transition hover:border-[#c9963b]"
            >
              Replay tutorial
            </button>
          </div>
        </section>
      </div>
    `;
  };

  const renderShell = (): void => {
    container.innerHTML = `
      <div class="min-h-screen bg-[#08080a] text-[#e5dcc8]">
        <header class="relative overflow-hidden border-b border-[#262420] bg-[#08080a]">
          <img
            src="/assets/scenes/photo-f186551998-960.jpg"
            alt=""
            aria-hidden="true"
            class="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20 brightness-50"
          />
          <div class="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#08080a]/75 via-[#08080a]/85 to-[#08080a]"></div>

          <div class="relative mx-auto max-w-6xl px-5 pt-5 sm:px-8">
            <div class="flex flex-wrap items-center justify-between gap-4 pb-5">
              <div>
                <div class="flex items-center gap-3">
                  <span class="font-serif text-xl font-bold tracking-[0.22em] text-[#ece3d1]">EUNIOA</span>
                  <span class="h-3 w-px bg-[#3a342a]"></span>
                  <span class="font-mono text-[11px] uppercase tracking-[0.2em] text-[#c9963b]">Campaign Archive</span>
                </div>
                <div class="mt-1.5 flex flex-wrap items-center gap-x-3 text-xs text-[#9e9687]">
                  <span>Traveler <strong class="text-[#ece3d1]">${escapeHtml(account.username)}</strong></span>
                  <span class="font-mono text-[11px] text-[#726b5e]">${escapeHtml(props.wasmStatus)}</span>
                </div>
              </div>

              <div class="flex items-center gap-3">
                <div id="hub-slot-pips" class="hidden items-center gap-1.5 sm:flex" aria-label="Active campaign slots used"></div>

                <button
                  id="hub-guide-btn"
                  type="button"
                  class="border border-[#c9963b]/60 bg-[#14110b] px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#f0cf88] transition hover:bg-[#c9963b] hover:text-[#08080a]"
                >
                  How to play
                </button>

                <button
                  id="hub-sign-out-btn"
                  type="button"
                  class="border border-[#3a342a] bg-[#0d0d10] px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#c8bfad] transition hover:border-[#9f2c2c] hover:text-[#f5b7b7]"
                >
                  Sign out
                </button>
              </div>
            </div>

            <nav class="flex gap-6 overflow-x-auto border-t border-[#262420]/80 pt-1" role="tablist" aria-label="Campaign archive sections">
              <button
                type="button"
                role="tab"
                data-hub-tab="campaigns"
                class="shrink-0 border-b-2 py-3 font-serif text-xs font-bold uppercase tracking-[0.16em] transition-colors duration-200"
              ></button>
              <button
                type="button"
                role="tab"
                data-hub-tab="create"
                class="shrink-0 border-b-2 py-3 font-serif text-xs font-bold uppercase tracking-[0.16em] transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Forge new
              </button>
              <button
                type="button"
                role="tab"
                data-hub-tab="history"
                class="shrink-0 border-b-2 py-3 font-serif text-xs font-bold uppercase tracking-[0.16em] transition-colors duration-200"
              ></button>
              <button
                type="button"
                role="tab"
                data-hub-tab="settings"
                class="shrink-0 border-b-2 py-3 font-serif text-xs font-bold uppercase tracking-[0.16em] transition-colors duration-200"
              >
                Milestones &amp; settings
              </button>
            </nav>
          </div>
        </header>

        <main id="hub-main" class="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-10"></main>
      </div>
    `;

    container.querySelector("#hub-sign-out-btn")?.addEventListener("click", props.onSignOut);
    container.querySelector("#hub-guide-btn")?.addEventListener("click", () => {
      openTutorialOverlay();
    });

    container.querySelectorAll<HTMLButtonElement>("[data-hub-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextTab = btn.dataset.hubTab as HubTab | undefined;
        const slotsFull = account.activeCampaigns.length >= MAX_ACTIVE_CAMPAIGNS;
        if (!nextTab || nextTab === activeTab || (nextTab === "create" && slotsFull)) {
          return;
        }
        activeTab = nextTab;
        noticeMessage = "";
        renderTabContent(true);
      });
    });
  };

  const syncHeaderState = (): void => {
    const slotsFull = account.activeCampaigns.length >= MAX_ACTIVE_CAMPAIGNS;
    const pipsEl = container.querySelector<HTMLElement>("#hub-slot-pips");
    if (pipsEl) {
      pipsEl.innerHTML = `
        ${Array.from({ length: MAX_ACTIVE_CAMPAIGNS })
          .map(
            (_, idx) =>
              `<span class="h-2.5 w-2.5 border transition-colors duration-200 ${
                idx < account.activeCampaigns.length
                  ? "border-[#d9a441] bg-[#c9963b]"
                  : "border-[#3a342a] bg-[#0d0d10]"
              }"></span>`
          )
          .join("")}
        <span class="ml-1.5 font-mono text-[11px] text-[#a8a090]">${account.activeCampaigns.length}/${MAX_ACTIVE_CAMPAIGNS}</span>
      `;
    }

    container.querySelectorAll<HTMLButtonElement>("[data-hub-tab]").forEach((btn) => {
      const tab = btn.dataset.hubTab as HubTab | undefined;
      const isSelected = tab === activeTab;
      btn.setAttribute("aria-selected", String(isSelected));
      btn.classList.toggle("border-[#c9963b]", isSelected);
      btn.classList.toggle("text-[#ece3d1]", isSelected);
      btn.classList.toggle("border-transparent", !isSelected);
      btn.classList.toggle("text-[#7c7568]", !isSelected);
      btn.classList.toggle("hover:text-[#c8bfad]", !isSelected);
      if (tab === "campaigns") {
        btn.textContent = `Campaigns (${account.activeCampaigns.length}/${MAX_ACTIVE_CAMPAIGNS})`;
      } else if (tab === "history") {
        btn.textContent = `Run history (${account.runHistory.length})`;
      } else if (tab === "create") {
        btn.disabled = slotsFull;
      }
    });
  };

  const renderTabContent = (animate: boolean): void => {
    syncHeaderState();
    const slotsFull = account.activeCampaigns.length >= MAX_ACTIVE_CAMPAIGNS;
    const mainEl = container.querySelector<HTMLElement>("#hub-main");
    if (!mainEl) {
      return;
    }

    mainEl.classList.remove("eunioa-panel-fade");
    if (animate) {
      void mainEl.offsetWidth;
      mainEl.classList.add("eunioa-panel-fade");
    }

    if (activeTab === "create") {
      mountCampaignCreator(mainEl, {
        account,
        manager: props.manager,
        calculator: props.calculator,
        onCreated: (nextAccount) => {
          updateAccount(nextAccount);
          noticeMessage = "New campaign slot forged and sealed into your archive.";
          activeTab = "campaigns";
          renderTabContent(true);
        },
        onCancel: () => {
          activeTab = "campaigns";
          renderTabContent(true);
        },
        onOpenSettings: () => {
          activeTab = "settings";
          renderTabContent(true);
        }
      });
      return;
    }

    mainEl.innerHTML =
      activeTab === "campaigns"
        ? renderCampaignsTab()
        : activeTab === "history"
          ? renderHistoryTab()
          : renderSettingsTab();

    mainEl.querySelector("#hub-create-btn")?.addEventListener("click", () => {
      if (!slotsFull) {
        activeTab = "create";
        noticeMessage = "";
        renderTabContent(true);
      }
    });

    mainEl.querySelectorAll<HTMLButtonElement>("[data-open-create]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!slotsFull) {
          activeTab = "create";
          noticeMessage = "";
          renderTabContent(true);
        }
      });
    });

    mainEl.querySelectorAll<HTMLButtonElement>("[data-resume-slot]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const slotId = btn.dataset.resumeSlot;
        const found = account.activeCampaigns.find((s) => s.slotId === slotId);
        if (found) {
          props.onLaunchCampaign(found);
        }
      });
    });

    mainEl.querySelectorAll<HTMLButtonElement>("[data-abandon-slot]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const slotId = btn.dataset.abandonSlot;
        if (!slotId) {
          return;
        }
        const res = props.manager.abandonCampaign(account, slotId);
        if (res.ok) {
          updateAccount(res.account);
          noticeMessage = "Campaign abandoned, sealed into Run History, and slot freed.";
          renderTabContent(false);
        }
      });
    });

    mainEl.querySelectorAll<HTMLButtonElement>("[data-delete-slot]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const slotId = btn.dataset.deleteSlot;
        if (!slotId) {
          return;
        }
        const res = props.manager.deleteCampaign(account, slotId);
        if (res.ok) {
          updateAccount(res.account);
          noticeMessage = "Campaign slot deleted and freed.";
          renderTabContent(false);
        }
      });
    });

    mainEl
      .querySelector<HTMLInputElement>("#dev-custom-class-toggle")
      ?.addEventListener("change", (e) => {
        const checked = (e.target as HTMLInputElement).checked;
        const nextAccount = props.manager.setDevCustomClassUnlock(account, checked);
        updateAccount(nextAccount);
        renderTabContent(false);
      });

    mainEl.querySelector("#reset-tutorial-btn")?.addEventListener("click", () => {
      resetTutorialProgress(typeof window !== "undefined" ? window.localStorage : null, account.username);
      noticeMessage = "Guided in-game tutorial reset — resume any campaign to replay it.";
      activeTab = "campaigns";
      renderTabContent(true);
    });
  };

  renderShell();
  renderTabContent(true);
}
