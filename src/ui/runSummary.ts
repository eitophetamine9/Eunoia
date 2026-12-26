import { getAsset, renderPlaceholderSvg } from "../assets/manifest.ts";
import type { AccountRecord, CampaignSlotRecord, RunHistoryRecord } from "../auth/types.ts";
import { getBiomeName, getClassName, MAX_ACTIVE_CAMPAIGNS } from "../campaign/roster.ts";
import { escapeHtml } from "../utils/sanitize.ts";
import { BIOME_SCENES, getBiomeScene } from "./scenes.ts";

export interface RunSummaryProps {
  account: AccountRecord;
  finalSlot: CampaignSlotRecord;
  archivedRun: RunHistoryRecord;
  reason: string;
  newlyUnlockedCustomClass: boolean;
  onReturnToHub: () => void;
}

export function mountRunSummary(container: HTMLElement, props: RunSummaryProps): void {
  const { account, finalSlot, archivedRun, reason, newlyUnlockedCustomClass } = props;
  const isVictory = archivedRun.outcome === "victory";
  const raceAsset = getAsset(finalSlot.raceId);
  const classAsset = getAsset(finalSlot.classId);
  const crownAsset = getAsset("ui_crown_milestone");
  const finalScene = getBiomeScene(finalSlot.biome);

  container.innerHTML = `
    <div class="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#08080a] px-4 py-10 text-[#e5dcc8]">
      <img
        src="${finalScene.imageSrc}"
        alt=""
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25 brightness-[0.35] saturate-50"
      />
      <div class="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#08080a] via-[#08080a]/75 to-[#08080a]/85"></div>

      <main class="relative z-10 w-full max-w-2xl border ${
        isVictory ? "border-[#4a3e28]" : "border-[#4a2222]"
      } bg-[#0d0d10]/95 shadow-2xl shadow-black/85">
        <div class="h-0.5 w-full bg-gradient-to-r from-transparent ${
          isVictory ? "via-[#c9963b]" : "via-[#9f2c2c]"
        } to-transparent"></div>

        <div class="space-y-7 p-6 sm:p-8">
          <header class="flex flex-col gap-4 border-b border-[#262420] pb-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p class="font-mono text-[11px] font-bold uppercase tracking-[0.24em] ${
                isVictory ? "text-[#c9963b]" : "text-[#d98a8a]"
              }">
                ${isVictory ? "Journey complete · Victory" : "Fallen in the wilds"}
              </p>
              <h1 class="mt-1.5 font-serif text-3xl font-bold text-[#f3ecdd]">
                ${escapeHtml(finalSlot.campaignName)}
              </h1>
              <p class="mt-1.5 text-xs text-[#9e9687]">${escapeHtml(reason)}</p>
            </div>
            <div class="flex shrink-0 items-center gap-2">
              <div class="border border-[#3a342a] bg-[#08080a] p-1.5">
                ${raceAsset ? renderPlaceholderSvg(raceAsset, 40) : ""}
              </div>
              <div class="border border-[#2d2a24] bg-[#08080a] p-1.5">
                ${classAsset ? renderPlaceholderSvg(classAsset, 32) : ""}
              </div>
            </div>
          </header>

          ${
            newlyUnlockedCustomClass
              ? `
            <div class="flex items-center gap-3.5 border-l-2 border-[#c9963b] bg-[#16120a] p-4 text-xs text-[#f0cf88]">
              ${crownAsset ? renderPlaceholderSvg(crownAsset, 32) : ""}
              <div>
                <div class="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#c9963b]">Milestone unlocked</div>
                <p class="mt-0.5 text-[#ece3d1]">
                  The <strong>Custom Class Builder</strong> is now permanently unlocked for <strong>${escapeHtml(account.username)}</strong>.
                </p>
              </div>
            </div>`
              : ""
          }

          <section class="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div class="border border-[#24221e] bg-[#09090c] p-3.5">
              <div class="font-mono text-[10px] uppercase tracking-wider text-[#7c7568]">Class</div>
              <div class="mt-1 font-serif text-xs font-bold text-[#ece3d1]">${escapeHtml(getClassName(finalSlot.classId, finalSlot.customClass))}</div>
              <div class="mt-0.5 font-mono text-[11px] text-[#c9963b]">Level ${finalSlot.level}</div>
            </div>
            <div class="border border-[#24221e] bg-[#09090c] p-3.5">
              <div class="font-mono text-[10px] uppercase tracking-wider text-[#7c7568]">Difficulty</div>
              <div class="mt-1 font-mono text-xs font-bold uppercase text-[#ece3d1]">${escapeHtml(finalSlot.difficulty)}</div>
              <div class="mt-0.5 font-mono text-[11px] text-[#726b5e]">Seed #${finalSlot.seed}</div>
            </div>
            <div class="border border-[#24221e] bg-[#09090c] p-3.5">
              <div class="font-mono text-[10px] uppercase tracking-wider text-[#7c7568]">Final biome</div>
              <div class="mt-1 font-serif text-xs font-bold text-[#ece3d1]">${escapeHtml(getBiomeName(finalSlot.biome))}</div>
              <div class="mt-0.5 font-mono text-[11px] text-[#726b5e]">${finalSlot.exploredTileCount ?? finalSlot.exploredTiles?.length ?? 0} tiles explored</div>
            </div>
            <div class="border border-[#24221e] bg-[#09090c] p-3.5">
              <div class="font-mono text-[10px] uppercase tracking-wider text-[#7c7568]">Companions</div>
              <div class="mt-1 font-mono text-lg font-bold text-[#6ee7b7]">${finalSlot.companions.length}</div>
              <div class="font-mono text-[10px] text-[#726b5e]">Slots ${account.activeCampaigns.length}/${MAX_ACTIVE_CAMPAIGNS}</div>
            </div>
          </section>

          <section class="space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h2 class="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#c9963b]">
                Bosses defeated (${archivedRun.bossesDefeated.length} / 4)
              </h2>
              <span class="font-mono text-[10px] uppercase tracking-wider text-[#6ee7b7]">
                Saved to Chronicle · Slot freed
              </span>
            </div>

            <div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              ${BIOME_SCENES.map((scene) => {
                const bossAsset = getAsset(scene.bossId);
                const slain = archivedRun.bossesDefeated.includes(scene.bossId);
                return `
                  <div class="relative overflow-hidden border ${
                    slain ? "border-[#3d8b6e]/60" : "border-[#24221e] opacity-60"
                  } bg-[#09090c]">
                    <img
                      src="${scene.thumbSrc}"
                      alt=""
                      aria-hidden="true"
                      class="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20 saturate-50"
                    />
                    <div class="relative flex items-center justify-between gap-2.5 px-3 py-2.5">
                      <div class="flex items-center gap-2.5">
                        <div class="border border-[#332e26] bg-[#08080a] p-0.5">
                          ${bossAsset ? renderPlaceholderSvg(bossAsset, 28) : ""}
                        </div>
                        <span class="font-serif text-xs font-bold text-[#ece3d1]">${escapeHtml(scene.bossName)}</span>
                      </div>
                      <span class="font-mono text-[10px] font-bold uppercase tracking-wider ${
                        slain ? "text-[#6ee7b7]" : "text-[#726b5e]"
                      }">
                        ${slain ? "Slain" : "Stood"}
                      </span>
                    </div>
                  </div>`;
              }).join("")}
            </div>
          </section>

          <footer class="pt-1">
            <button
              id="summary-return-hub-btn"
              type="button"
              class="w-full border border-[#d9a441] bg-[#c9963b] px-5 py-3 text-xs font-bold uppercase tracking-[0.2em] text-[#08080a] transition hover:-translate-y-0.5 hover:bg-[#d8a74c] active:translate-y-0"
            >
              Return to your journeys (${account.activeCampaigns.length}/${MAX_ACTIVE_CAMPAIGNS} active)
            </button>
          </footer>
        </div>
      </main>
    </div>
  `;

  container
    .querySelector<HTMLButtonElement>("#summary-return-hub-btn")
    ?.addEventListener("click", props.onReturnToHub);
}
