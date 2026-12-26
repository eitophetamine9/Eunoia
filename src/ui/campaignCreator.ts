import { getAsset, renderPlaceholderSvg } from "../assets/manifest.ts";
import type { AccountRecord, CharacterStats, CustomClassSpec, DifficultyId } from "../auth/types.ts";
import { generateRandomSeed, type CampaignManager } from "../campaign/manager.ts";
import {
  BIOME_OPTIONS,
  createDefaultCustomClass,
  CUSTOM_CLASS_BUDGET,
  CUSTOM_CLASS_MAX_STAT,
  DIFFICULTY_OPTIONS,
  isCustomClassUnlocked,
  SKILL_POOL,
  STARTER_CLASSES
} from "../campaign/roster.ts";
import { escapeHtml } from "../utils/sanitize.ts";
import type { BuildCalculator } from "../wasm/bridge.ts";
import { hydrateArtworkSlots, renderArtworkShowcaseHtml } from "./artwork.ts";
import { PLAYABLE_RACES } from "./races.ts";
import { getBiomeScene } from "./scenes.ts";

export interface CampaignCreatorProps {
  account: AccountRecord;
  manager: CampaignManager;
  calculator: BuildCalculator;
  onCreated: (nextAccount: AccountRecord) => void;
  onCancel: () => void;
  onOpenSettings: () => void;
}

type CustomStatKey = "vitality" | "endurance" | "guard" | "might" | "agility" | "critSetup";

const CUSTOM_STAT_ROWS: { key: CustomStatKey; label: string; effect: string }[] = [
  { key: "vitality", label: "Vitality", effect: "+8 Max HP / pt" },
  { key: "endurance", label: "Endurance", effect: "+6 Stamina / pt" },
  { key: "guard", label: "Guard", effect: "+2 Armor / pt" },
  { key: "might", label: "Might", effect: "+2 Attack / pt" },
  { key: "agility", label: "Agility", effect: "+2 Agility / pt" },
  { key: "critSetup", label: "Crit Setup", effect: "+2 Crit Setup / pt" }
];

interface StatBarSpec {
  key: keyof CharacterStats;
  label: string;
  max: number;
  suffix: string;
}

const HERO_STAT_SPECS: StatBarSpec[] = [
  { key: "maxHp", label: "Max HP", max: 175, suffix: "" },
  { key: "maxStamina", label: "Stamina", max: 125, suffix: "" },
  { key: "armor", label: "Armor", max: 24, suffix: "" },
  { key: "attack", label: "Attack", max: 26, suffix: "" },
  { key: "agility", label: "Agility", max: 24, suffix: "" },
  { key: "perception", label: "Perception", max: 24, suffix: "" },
  { key: "critSetup", label: "Crit Setup", max: 24, suffix: "" },
  { key: "hazardResist", label: "Hazard Resistance", max: 50, suffix: "%" }
];

function tweenStatNumber(
  el: HTMLElement,
  from: number,
  to: number,
  suffix: string,
  reducedMotion: boolean
): void {
  if (reducedMotion || from === to) {
    el.textContent = `${to}${suffix}`;
    return;
  }
  const durationMs = 240;
  const startMs = performance.now();
  const step = (nowMs: number): void => {
    if (!el.isConnected) {
      return;
    }
    const t = Math.min(1, (nowMs - startMs) / durationMs);
    const eased = 1 - Math.pow(1 - t, 3);
    const cur = Math.round(from + (to - from) * eased);
    el.textContent = `${cur}${suffix}`;
    if (t < 1) {
      requestAnimationFrame(step);
    }
  };
  requestAnimationFrame(step);
}

export function mountCampaignCreator(container: HTMLElement, props: CampaignCreatorProps): void {
  const unlocked = isCustomClassUnlocked(props.account.milestones);
  const reducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

  let campaignName = `Expedition ${props.account.milestones.totalRunsAttempted + 1}`;
  let seed = generateRandomSeed();
  let biome = BIOME_OPTIONS[0].id;
  let difficulty: DifficultyId = "oathsworn";
  let raceId = PLAYABLE_RACES[0].assetId;
  let classId = STARTER_CLASSES[0].id;
  let customSpec: CustomClassSpec = createDefaultCustomClass();
  let errorMessage = "";
  let prevStats: CharacterStats | null = null;
  let lastArtworkKey = "";

  const allocatedPoints = (): number =>
    customSpec.vitality +
    customSpec.endurance +
    customSpec.guard +
    customSpec.might +
    customSpec.agility +
    customSpec.critSetup;

  const primarySkills = SKILL_POOL.filter((s) => s.slot === "primary");
  const tacticalSkills = SKILL_POOL.filter((s) => s.slot === "tactical");
  const customAsset = getAsset("class_custom");

  container.innerHTML = `
    <div class="space-y-8">
      <div class="flex flex-wrap items-end justify-between gap-4 border-b border-[#262420] pb-5">
        <div>
          <p class="font-mono text-[11px] uppercase tracking-[0.22em] text-[#c9963b]">New journey</p>
          <h2 class="mt-1 font-serif text-2xl font-bold text-[#ece3d1] sm:text-3xl">Shape your expedition</h2>
        </div>
        <button
          id="creator-cancel-btn"
          type="button"
          class="border border-[#3a342a] bg-[#0d0d10] px-4 py-2 text-xs font-bold uppercase tracking-[0.16em] text-[#c8bfad] transition hover:border-[#c9963b] hover:text-[#f0cf88]"
        >
          Back to archive
        </button>
      </div>

      <form id="campaign-create-form" class="grid grid-cols-1 gap-8 lg:grid-cols-12" novalidate>
        <div class="space-y-8 lg:col-span-8">
          <section class="border border-[#262420] bg-[#0d0d10] p-5 sm:p-6">
            <div class="font-mono text-[11px] uppercase tracking-[0.22em] text-[#c9963b]">01 / Biome, seed &amp; difficulty</div>

            <div class="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label for="camp-name" class="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#a8a090]">
                  Campaign name
                </label>
                <input
                  id="camp-name"
                  type="text"
                  maxlength="32"
                  value="${escapeHtml(campaignName)}"
                  class="mt-1.5 w-full border border-[#2d2a24] bg-[#08080a] px-3.5 py-2.5 text-sm text-[#ece3d1] transition focus:border-[#c9963b]"
                />
              </div>
              <div>
                <label for="camp-seed" class="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#a8a090]">
                  World seed
                </label>
                <div class="mt-1.5 flex gap-2">
                  <input
                    id="camp-seed"
                    type="number"
                    min="1"
                    max="999999999"
                    value="${seed}"
                    class="w-full border border-[#2d2a24] bg-[#08080a] px-3.5 py-2.5 font-mono text-sm text-[#ece3d1] transition focus:border-[#c9963b]"
                  />
                  <button
                    id="reroll-seed-btn"
                    type="button"
                    class="shrink-0 border border-[#3a342a] bg-[#141311] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#c9963b] transition hover:border-[#c9963b]"
                  >
                    Roll
                  </button>
                </div>
              </div>
            </div>

            <div class="mt-6">
              <span class="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#a8a090]">Starting biome</span>
              <div class="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                ${BIOME_OPTIONS.map((b) => {
                  const scene = getBiomeScene(b.id);
                  return `
                    <button
                      type="button"
                      data-biome-id="${b.id}"
                      class="group relative h-24 overflow-hidden border text-left transition"
                    >
                      <img
                        src="${scene.thumbSrc}"
                        alt="${escapeHtml(scene.alt)}"
                        loading="lazy"
                        class="pointer-events-none absolute inset-0 h-full w-full object-cover brightness-[0.38] saturate-[0.7] transition duration-500 group-hover:scale-[1.04]"
                      />
                      <div class="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#08080a] via-[#08080a]/50 to-transparent"></div>
                      <div class="relative flex h-full flex-col justify-end p-3">
                        <span data-biome-title class="font-serif text-sm font-bold">${escapeHtml(b.name)}</span>
                        <span class="font-mono text-[10px] text-[#a8a090]">${escapeHtml(b.ruler)}</span>
                      </div>
                    </button>`;
                }).join("")}
              </div>
            </div>

            <div class="mt-6">
              <span class="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#a8a090]">Difficulty tier</span>
              <div class="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                ${DIFFICULTY_OPTIONS.map(
                  (d) => `
                  <button
                    type="button"
                    data-difficulty-id="${d.id}"
                    class="flex flex-col border p-3 text-left transition"
                  >
                    <span data-diff-title class="font-serif text-xs font-bold uppercase tracking-wider">${escapeHtml(d.name)}</span>
                    <span class="mt-1 text-[11px] leading-snug text-[#8d8577]">${escapeHtml(d.summary)}</span>
                  </button>`
                ).join("")}
              </div>
            </div>
          </section>

          <section class="border border-[#262420] bg-[#0d0d10] p-5 sm:p-6">
            <div class="font-mono text-[11px] uppercase tracking-[0.22em] text-[#c9963b]">02 / Race</div>
            <div class="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              ${PLAYABLE_RACES.map((race) => {
                const asset = getAsset(race.assetId);
                return `
                  <button
                    type="button"
                    data-race-id="${race.assetId}"
                    class="flex items-start gap-3.5 border p-3.5 text-left transition"
                  >
                    <div class="shrink-0 border border-[#332e26] bg-[#08080a] p-1">
                      ${asset ? renderPlaceholderSvg(asset, 38) : ""}
                    </div>
                    <div class="min-w-0">
                      <div class="font-serif text-sm font-bold text-[#ece3d1]">${escapeHtml(race.name)}</div>
                      <div class="font-mono text-[10px] uppercase tracking-wider text-[#c9963b]">${escapeHtml(race.epithet)}</div>
                      <div class="mt-1 text-[11px] text-[#8d8577]">${escapeHtml(race.traits.join(" · "))}</div>
                    </div>
                  </button>`;
              }).join("")}
            </div>
          </section>

          <section class="border border-[#262420] bg-[#0d0d10] p-5 sm:p-6">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="font-mono text-[11px] uppercase tracking-[0.22em] text-[#c9963b]">03 / Class &amp; custom builder</div>
              ${
                unlocked
                  ? `<span class="border border-[#c9963b]/50 bg-[#c9963b]/12 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#f0cf88]">Custom Class Unlocked</span>`
                  : `<button type="button" id="goto-milestone-settings" class="font-mono text-[11px] text-[#c9963b] underline hover:text-[#f0cf88]">Unlock in Milestones &amp; Settings</button>`
              }
            </div>

            <div class="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              ${STARTER_CLASSES.map((cls) => {
                const asset = getAsset(cls.id);
                return `
                  <button
                    type="button"
                    data-class-id="${cls.id}"
                    class="flex items-start gap-3.5 border p-3.5 text-left transition"
                  >
                    <div class="shrink-0 border border-[#332e26] bg-[#08080a] p-1">
                      ${asset ? renderPlaceholderSvg(asset, 34) : ""}
                    </div>
                    <div class="min-w-0">
                      <div class="font-serif text-sm font-bold text-[#ece3d1]">${escapeHtml(cls.name)}</div>
                      <div class="font-mono text-[10px] uppercase tracking-wider text-[#9e9687]">${escapeHtml(cls.role)}</div>
                      <div class="mt-1 text-[11px] leading-snug text-[#8d8577]">${escapeHtml(cls.summary)}</div>
                    </div>
                  </button>`;
              }).join("")}

              <button
                type="button"
                data-class-id="class_custom"
                ${unlocked ? "" : "disabled"}
                class="flex items-start gap-3.5 border p-3.5 text-left transition sm:col-span-2 ${
                  !unlocked ? "cursor-not-allowed border-[#22201c] bg-[#09090c] opacity-55" : ""
                }"
              >
                <div class="shrink-0 border border-[#3a342a] bg-[#08080a] p-1">
                  ${customAsset ? renderPlaceholderSvg(customAsset, 36) : ""}
                </div>
                <div class="min-w-0 flex-1">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-serif text-sm font-bold text-[#f0cf88]">Custom Class Builder</span>
                    <span class="border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${
                      unlocked
                        ? "border-[#3d8b6e]/60 bg-[#0d1914] text-[#6ee7b7]"
                        : "border-[#332e26] bg-[#141311] text-[#8d8577]"
                    }">
                      ${unlocked ? "Unlocked" : "Milestone locked"}
                    </span>
                  </div>
                  <p class="mt-1 text-[11px] text-[#9e9687]">
                    ${
                      unlocked
                        ? "Spend 10 attribute points (up to 5 per stat) and pair any Primary + Tactical skill."
                        : "Unlocks once you defeat 1 Boss, finish 1 journey, or enable the early-access toggle in Settings."
                    }
                  </p>
                </div>
              </button>
            </div>

            <div id="custom-class-builder-host" class="mt-5 hidden space-y-5 border border-[#4a3e28] bg-[#0a0a0d] p-4 sm:p-5">
              <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#262420] pb-3">
                <span class="font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#c9963b]">Custom calling ledger</span>
                <span id="custom-points-label" class="font-mono text-xs font-bold"></span>
              </div>

              <div>
                <label for="custom-class-name" class="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#a8a090]">
                  Custom class title
                </label>
                <input
                  id="custom-class-name"
                  type="text"
                  maxlength="24"
                  value="${escapeHtml(customSpec.name)}"
                  class="mt-1.5 w-full border border-[#2d2a24] bg-[#08080a] px-3 py-2 text-sm text-[#ece3d1] focus:border-[#c9963b]"
                />
              </div>

              <div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                ${CUSTOM_STAT_ROWS.map(
                  (row) => `
                  <div class="flex items-center justify-between border border-[#262420] bg-[#0d0d10] px-3 py-2.5">
                    <div>
                      <div class="text-xs font-semibold text-[#ece3d1]">${row.label}</div>
                      <div class="font-mono text-[10px] text-[#7c7568]">${row.effect}</div>
                    </div>
                    <div class="flex items-center gap-2">
                      <button
                        type="button"
                        data-stat-dec="${row.key}"
                        class="h-6 w-6 border border-[#3a342a] bg-[#08080a] font-mono text-xs font-bold text-[#ece3d1] transition hover:border-[#c9963b] disabled:opacity-30"
                      >-</button>
                      <span data-stat-val="${row.key}" class="w-4 text-center font-mono text-xs font-bold text-[#f0cf88]">0</span>
                      <button
                        type="button"
                        data-stat-inc="${row.key}"
                        class="h-6 w-6 border border-[#3a342a] bg-[#08080a] font-mono text-xs font-bold text-[#ece3d1] transition hover:border-[#c9963b] disabled:opacity-30"
                      >+</button>
                    </div>
                  </div>`
                ).join("")}
              </div>

              <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label for="custom-primary-skill" class="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#a8a090]">Primary skill</label>
                  <select
                    id="custom-primary-skill"
                    class="mt-1.5 w-full border border-[#2d2a24] bg-[#08080a] px-3 py-2 text-xs text-[#ece3d1] focus:border-[#c9963b]"
                  >
                    ${primarySkills
                      .map(
                        (s) =>
                          `<option value="${s.id}" ${customSpec.primarySkill === s.id ? "selected" : ""}>${escapeHtml(s.name)} — ${escapeHtml(s.description)}</option>`
                      )
                      .join("")}
                  </select>
                </div>
                <div>
                  <label for="custom-tactical-skill" class="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#a8a090]">Tactical skill</label>
                  <select
                    id="custom-tactical-skill"
                    class="mt-1.5 w-full border border-[#2d2a24] bg-[#08080a] px-3 py-2 text-xs text-[#ece3d1] focus:border-[#c9963b]"
                  >
                    ${tacticalSkills
                      .map(
                        (s) =>
                          `<option value="${s.id}" ${customSpec.tacticalSkill === s.id ? "selected" : ""}>${escapeHtml(s.name)} — ${escapeHtml(s.description)}</option>`
                      )
                      .join("")}
                  </select>
                </div>
              </div>
            </div>
          </section>
        </div>

        <aside class="lg:col-span-4">
          <div class="sticky top-6 border border-[#332e26] bg-[#0d0d10]">
            <div class="h-px w-full bg-gradient-to-r from-transparent via-[#c9963b]/70 to-transparent"></div>
            <div class="p-5">
              <div class="flex items-baseline justify-between gap-2">
                <div>
                  <p class="font-mono text-[10px] uppercase tracking-[0.22em] text-[#c9963b]">Hero sheet</p>
                  <h3 class="mt-0.5 font-serif text-lg font-bold text-[#ece3d1]">Portrait &amp; attributes</h3>
                </div>
                <span id="hero-build-summary" class="font-mono text-[10px] uppercase tracking-wider text-[#9e9687]"></span>
              </div>

              <div id="creator-artwork-host" class="mt-4 grid grid-cols-5 items-end gap-2.5"></div>

              <div id="creator-budget-warning" class="mt-4 hidden border-l-2 border-[#c9963b] bg-[#14110b] px-3 py-2.5 text-xs text-[#f0cf88]"></div>

              <div id="creator-stat-bars" class="mt-4 space-y-2.5">
                ${HERO_STAT_SPECS.map(
                  (spec) => `
                  <div class="border border-[#24221e] bg-[#09090c] px-3 py-2" data-hero-stat="${spec.key}">
                    <div class="flex items-center justify-between text-xs">
                      <span class="text-[#9e9687]">${spec.label}</span>
                      <div class="flex items-center gap-1.5">
                        <span data-stat-delta class="font-mono text-[10px] font-bold"></span>
                        <span data-stat-num class="font-mono font-bold text-[#ece3d1]">0${spec.suffix}</span>
                      </div>
                    </div>
                    <div class="mt-1.5 h-1.5 overflow-hidden bg-[#1e1b18]">
                      <div data-stat-bar class="eunioa-stat-fill h-full bg-[#c9963b]" style="width: 0%"></div>
                    </div>
                  </div>`
                ).join("")}
              </div>

              <div id="creator-error-box" role="alert" class="mt-4 hidden border border-[#9f2c2c] bg-[#1a0c0d] p-3 text-xs text-[#f5b7b7]"></div>

              <button
                type="submit"
                class="mt-6 w-full border border-[#d9a441] bg-[#c9963b] px-4 py-3 text-xs font-bold uppercase tracking-[0.2em] text-[#08080a] transition hover:-translate-y-0.5 hover:bg-[#d8a74c] active:translate-y-0"
              >
                Begin journey
              </button>
            </div>
          </div>
        </aside>
      </form>
    </div>
  `;

  const syncUi = (animateBars: boolean): void => {
    container.querySelectorAll<HTMLButtonElement>("[data-biome-id]").forEach((btn) => {
      const active = btn.dataset.biomeId === biome;
      btn.classList.toggle("border-[#c9963b]", active);
      btn.classList.toggle("border-[#262420]", !active);
      btn.classList.toggle("hover:border-[#4a4133]", !active);
      const titleEl = btn.querySelector<HTMLElement>("[data-biome-title]");
      if (titleEl) {
        titleEl.classList.toggle("text-[#f0cf88]", active);
        titleEl.classList.toggle("text-[#ece3d1]", !active);
      }
    });

    container.querySelectorAll<HTMLButtonElement>("[data-difficulty-id]").forEach((btn) => {
      const active = btn.dataset.difficultyId === difficulty;
      btn.classList.toggle("border-[#c9963b]", active);
      btn.classList.toggle("bg-[#c9963b]/12", active);
      btn.classList.toggle("text-[#f3ecdd]", active);
      btn.classList.toggle("border-[#262420]", !active);
      btn.classList.toggle("bg-[#0a0a0d]", !active);
      btn.classList.toggle("text-[#9e9687]", !active);
      const titleEl = btn.querySelector<HTMLElement>("[data-diff-title]");
      if (titleEl) {
        titleEl.classList.toggle("text-[#f0cf88]", active);
        titleEl.classList.toggle("text-[#d7ccb8]", !active);
      }
    });

    container.querySelectorAll<HTMLButtonElement>("[data-race-id]").forEach((btn) => {
      const active = btn.dataset.raceId === raceId;
      btn.classList.toggle("border-[#c9963b]", active);
      btn.classList.toggle("bg-[#c9963b]/12", active);
      btn.classList.toggle("border-[#262420]", !active);
      btn.classList.toggle("bg-[#0a0a0d]", !active);
      btn.classList.toggle("hover:border-[#4a4133]", !active);
    });

    container.querySelectorAll<HTMLButtonElement>("[data-class-id]").forEach((btn) => {
      const id = btn.dataset.classId;
      if (id === "class_custom" && !unlocked) {
        return;
      }
      const active = id === classId;
      btn.classList.toggle("border-[#c9963b]", active);
      btn.classList.toggle("bg-[#c9963b]/12", active);
      if (id === "class_custom") {
        btn.classList.toggle("border-[#4a3e28]", !active);
        btn.classList.toggle("bg-[#12100c]", !active);
      } else {
        btn.classList.toggle("border-[#262420]", !active);
        btn.classList.toggle("bg-[#0a0a0d]", !active);
      }
    });

    const customHost = container.querySelector<HTMLElement>("#custom-class-builder-host");
    const showCustom = unlocked && classId === "class_custom";
    if (customHost) {
      const wasHidden = customHost.classList.contains("hidden");
      customHost.classList.toggle("hidden", !showCustom);
      if (showCustom && wasHidden) {
        customHost.classList.remove("eunioa-panel-fade");
        void customHost.offsetWidth;
        customHost.classList.add("eunioa-panel-fade");
      }
    }

    const usedPoints = allocatedPoints();
    const remainingPoints = CUSTOM_CLASS_BUDGET - usedPoints;
    const pointsLabel = container.querySelector<HTMLElement>("#custom-points-label");
    if (pointsLabel) {
      pointsLabel.textContent = `${usedPoints} / ${CUSTOM_CLASS_BUDGET} pts (${remainingPoints} remaining)`;
      pointsLabel.className = `font-mono text-xs font-bold ${
        remainingPoints === 0 ? "text-[#6ee7b7]" : "text-[#f0cf88]"
      }`;
    }

    for (const row of CUSTOM_STAT_ROWS) {
      const val = customSpec[row.key];
      const valEl = container.querySelector<HTMLElement>(`[data-stat-val="${row.key}"]`);
      const decBtn = container.querySelector<HTMLButtonElement>(`[data-stat-dec="${row.key}"]`);
      const incBtn = container.querySelector<HTMLButtonElement>(`[data-stat-inc="${row.key}"]`);
      if (valEl) valEl.textContent = String(val);
      if (decBtn) decBtn.disabled = val <= 0;
      if (incBtn) incBtn.disabled = val >= CUSTOM_CLASS_MAX_STAT || remainingPoints <= 0;
    }

    const raceProfile = PLAYABLE_RACES.find((r) => r.assetId === raceId) ?? PLAYABLE_RACES[0];
    const starterClass = STARTER_CLASSES.find((c) => c.id === classId);
    const classTitle =
      classId === "class_custom" ? customSpec.name.trim() || "Custom Class" : starterClass?.name ?? classId;
    const classSubtitle =
      classId === "class_custom" ? "Custom Build" : starterClass?.role ?? "Class";

    const summaryEl = container.querySelector<HTMLElement>("#hero-build-summary");
    if (summaryEl) {
      summaryEl.textContent = `${raceProfile.name} · ${classTitle}`;
    }

    const artworkKey = `${raceId}|${classId}|${classTitle}`;
    if (artworkKey !== lastArtworkKey) {
      lastArtworkKey = artworkKey;
      const artworkHost = container.querySelector<HTMLElement>("#creator-artwork-host");
      if (artworkHost) {
        artworkHost.innerHTML = `
          <div class="col-span-3">
            ${renderArtworkShowcaseHtml(raceId, "race", raceProfile.name, "Race portrait")}
          </div>
          <div class="col-span-2">
            ${renderArtworkShowcaseHtml(classId, "class", classTitle, classSubtitle, true)}
          </div>
        `;
        hydrateArtworkSlots(artworkHost);
      }
    }

    const statsPreview = props.calculator.computeBuildStats(
      raceId,
      classId,
      classId === "class_custom" ? customSpec : null
    );
    const warningEl = container.querySelector<HTMLElement>("#creator-budget-warning");
    const barsHost = container.querySelector<HTMLElement>("#creator-stat-bars");

    if (!statsPreview.ok) {
      if (warningEl) {
        warningEl.textContent = `Allocate all ${CUSTOM_CLASS_BUDGET} points (${usedPoints}/${CUSTOM_CLASS_BUDGET}) to compute attributes.`;
        warningEl.classList.remove("hidden");
      }
      barsHost?.classList.add("opacity-45");
    } else {
      warningEl?.classList.add("hidden");
      barsHost?.classList.remove("opacity-45");
      const nextStats = statsPreview.stats;
      for (const spec of HERO_STAT_SPECS) {
        const rowEl = container.querySelector<HTMLElement>(`[data-hero-stat="${spec.key}"]`);
        if (!rowEl) {
          continue;
        }
        const numEl = rowEl.querySelector<HTMLElement>("[data-stat-num]");
        const deltaEl = rowEl.querySelector<HTMLElement>("[data-stat-delta]");
        const barEl = rowEl.querySelector<HTMLElement>("[data-stat-bar]");
        const nextVal = nextStats[spec.key];
        const prevVal = prevStats ? prevStats[spec.key] : nextVal;
        const delta = nextVal - prevVal;
        const pct = Math.min(100, Math.round((nextVal / spec.max) * 100));

        if (barEl) {
          barEl.style.width = `${pct}%`;
          barEl.classList.toggle("bg-[#e6b95c]", animateBars && delta > 0);
          barEl.classList.toggle("bg-[#c9963b]", !(animateBars && delta > 0));
        }
        if (numEl) {
          tweenStatNumber(numEl, prevVal, nextVal, spec.suffix, !animateBars || reducedMotion);
        }
        if (deltaEl) {
          deltaEl.classList.remove("eunioa-stat-delta");
          if (animateBars && delta !== 0) {
            deltaEl.textContent = delta > 0 ? `+${delta}` : `${delta}`;
            deltaEl.className = `eunioa-stat-delta font-mono text-[10px] font-bold ${
              delta > 0 ? "text-[#6ee7b7]" : "text-[#f39c9c]"
            }`;
            void deltaEl.offsetWidth;
          } else {
            deltaEl.textContent = "";
          }
        }
      }
      prevStats = { ...nextStats };
    }

    const errBox = container.querySelector<HTMLElement>("#creator-error-box");
    if (errBox) {
      if (errorMessage) {
        errBox.textContent = errorMessage;
        errBox.classList.remove("hidden");
      } else {
        errBox.classList.add("hidden");
      }
    }
  };

  container.querySelector("#creator-cancel-btn")?.addEventListener("click", props.onCancel);
  container
    .querySelector("#goto-milestone-settings")
    ?.addEventListener("click", props.onOpenSettings);

  container.querySelector<HTMLInputElement>("#camp-name")?.addEventListener("input", (e) => {
    campaignName = (e.target as HTMLInputElement).value;
  });
  const seedInput = container.querySelector<HTMLInputElement>("#camp-seed");
  seedInput?.addEventListener("input", (e) => {
    seed = Number((e.target as HTMLInputElement).value);
  });
  container.querySelector("#reroll-seed-btn")?.addEventListener("click", () => {
    seed = generateRandomSeed();
    if (seedInput) {
      seedInput.value = String(seed);
    }
  });

  container.querySelectorAll<HTMLButtonElement>("[data-biome-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      biome = btn.dataset.biomeId ?? biome;
      syncUi(false);
    });
  });
  container.querySelectorAll<HTMLButtonElement>("[data-difficulty-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      difficulty = (btn.dataset.difficultyId as DifficultyId) ?? difficulty;
      syncUi(false);
    });
  });
  container.querySelectorAll<HTMLButtonElement>("[data-race-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.dataset.raceId;
      if (next && next !== raceId) {
        raceId = next;
        syncUi(true);
      }
    });
  });
  container.querySelectorAll<HTMLButtonElement>("[data-class-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextId = btn.dataset.classId;
      if (!nextId || (nextId === "class_custom" && !unlocked) || nextId === classId) {
        return;
      }
      classId = nextId;
      errorMessage = "";
      syncUi(true);
    });
  });

  container.querySelector<HTMLInputElement>("#custom-class-name")?.addEventListener("input", (e) => {
    customSpec = { ...customSpec, name: (e.target as HTMLInputElement).value };
    syncUi(false);
  });
  container
    .querySelector<HTMLSelectElement>("#custom-primary-skill")
    ?.addEventListener("change", (e) => {
      customSpec = { ...customSpec, primarySkill: (e.target as HTMLSelectElement).value };
    });
  container
    .querySelector<HTMLSelectElement>("#custom-tactical-skill")
    ?.addEventListener("change", (e) => {
      customSpec = { ...customSpec, tacticalSkill: (e.target as HTMLSelectElement).value };
    });

  container.querySelectorAll<HTMLButtonElement>("[data-stat-inc]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.statInc as CustomStatKey;
      if (customSpec[key] < CUSTOM_CLASS_MAX_STAT && allocatedPoints() < CUSTOM_CLASS_BUDGET) {
        customSpec = { ...customSpec, [key]: customSpec[key] + 1 };
        syncUi(true);
      }
    });
  });
  container.querySelectorAll<HTMLButtonElement>("[data-stat-dec]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.statDec as CustomStatKey;
      if (customSpec[key] > 0) {
        customSpec = { ...customSpec, [key]: customSpec[key] - 1 };
        syncUi(true);
      }
    });
  });

  container
    .querySelector<HTMLFormElement>("#campaign-create-form")
    ?.addEventListener("submit", (e) => {
      e.preventDefault();
      const result = props.manager.createCampaign(props.account, {
        campaignName,
        seed,
        biome,
        raceId,
        classId,
        customClass: classId === "class_custom" ? customSpec : null,
        difficulty
      });
      if (!result.ok) {
        errorMessage = result.message;
        syncUi(false);
        return;
      }
      props.onCreated(result.account);
    });

  syncUi(false);
}
