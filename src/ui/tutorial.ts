import { getAsset, renderPlaceholderSvg } from "../assets/manifest.ts";
import { escapeHtml } from "../utils/sanitize.ts";
import type { DiceTriggerKind } from "../wasm/bridge.ts";
import { localCombatOracle } from "../world/combatOracle.ts";

export interface TutorialPoint {
  title: string;
  body: string;
  keyHint?: string;
}

export interface TutorialChapter {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  intro: string;
  points: TutorialPoint[];
  diceAssetId?: string;
  callout: string;
}

export const TUTORIAL_CHAPTERS: TutorialChapter[] = [
  {
    id: "explore",
    number: "01",
    title: "Wandering the Realms",
    subtitle: "Uncharted wilds, fog, and landmarks",
    intro:
      "Eunioa unfolds in real time at a calm, deliberate pace. There are no turns to wait on and no frantic bullet storms—only careful steps through shadowed lands.",
    points: [
      {
        title: "Move at your own rhythm",
        body: "Walk freely with WASD or Arrow keys on desktop, or glide the thumb stick on mobile. Every realm shifts seamlessly into the next as you roam.",
        keyHint: "WASD / Arrows"
      },
      {
        title: "Reveal the shrouded map",
        body: "Thick fog hides uncharted ground until you draw near. Heroes with keen Sight uncover hidden paths, shrines, and lurking foes sooner.",
        keyHint: "Top-right map"
      },
      {
        title: "Inspect everything you meet",
        body: "Approach wanderers, campfires, shrines, relic chests, altars, or sealed gates and press E (or tap Speak / Inspect) to open a conversation or choose your course.",
        keyHint: "E / Interact"
      },
      {
        title: "Rest by campfires to save",
        body: "Wayfarer Campfires mend all wounds, refill stamina, renew your Last Stand, and record your journey safely to its slot.",
        keyHint: "Auto-saves too"
      }
    ],
    callout:
      "Follow the golden Sanctum compass in the top bar whenever you feel ready to challenge a Realm Ruler."
  },
  {
    id: "combat",
    number: "02",
    title: "Measured Combat",
    subtitle: "Positioning, stamina, and timing",
    intro:
      "Every ordinary blow obeys your strength, armor, and stance—never an unlucky miss. Victory belongs to reading enemy intent and spending stamina wisely.",
    points: [
      {
        title: "Read aggro rings & telegraphs",
        body: "Enemies only engage once you cross their aggro range. When an attack telegraph or AoE zone glows around them, step clear or brace your guard before it lands.",
        keyHint: "Watch telegraphs"
      },
      {
        title: "Spend stamina deliberately",
        body: "Basic Strikes, your Primary Skill, your Tactical Skill, and Dash & Guard all draw from your golden Stamina bar. Pause a breath between exchanges to recover.",
        keyHint: "Click / J · 1 · 2"
      },
      {
        title: "Dash to evade and brace",
        body: "Press Space to surge clear of danger while briefly bracing your guard—cutting incoming harm in half and leaving attackers open to a counter.",
        keyHint: "Space"
      },
      {
        title: "Claim the rear flank",
        body: "Slipping behind a foe or breaking their poise marks them Exposed, priming your Crit Setup to trigger a True Crit.",
        keyHint: "Flank & punish"
      }
    ],
    callout:
      "Stamina returns swiftly when you hold still or pace your strikes. Never empty the bar inside a boss's warning ring."
  },
  {
    id: "dice",
    number: "03",
    title: "When the Dice Roll",
    subtitle: "Five rare turning points of fate",
    intro:
      "Ordinary strikes and footsteps stay strictly in your hands. Polyhedral dice awaken only at five dramatic crossroads where fortune itself weighs in:",
    points: [
      {
        title: "True Crit (d12)",
        body: "Strike an Exposed or flanked enemy with enough Crit Setup and a d12 rolls to multiply your damage and stagger the target.",
        keyHint: "d12 · Flank"
      },
      {
        title: "Companion Contract (d20)",
        body: "Speak with a wanderer in the wilds and offer a contract. A d20 roll decides whether they join you as a permanent companion for this campaign.",
        keyHint: "d20 · Speak [E]"
      },
      {
        title: "Fate Breach (d20 + d6)",
        body: "Press F near hazards or visit a Shrine of Fate to disarm every hazard in the clearing—aided by your Hazard Resistance.",
        keyHint: "d20 + d6 · [F]"
      },
      {
        title: "Relics, Bargains & Last Stand (d8 / d20)",
        body: "Ancient chests and dark altars roll a d8 for lasting boons or perilous trades. If a fatal blow would fell you, a d20 Last Stand offers one final breath.",
        keyHint: "d8 / d20"
      }
    ],
    diceAssetId: "dice_d20",
    callout:
      "Every roll displays the exact die, your stat bonus, and the target number so nothing ever happens behind a curtain."
  },
  {
    id: "journeys",
    number: "04",
    title: "Allies, Rulers & Journeys",
    subtitle: "Companions, four bosses, and five save slots",
    intro:
      "Your local account holds up to five separate adventures at once—each with its own world layout, hero build, sworn companions, and chronicle.",
    points: [
      {
        title: "Travel with up to two companions",
        body: "Sworn allies follow your footsteps, guard your flanks in battle, and stay bound to your campaign across every save.",
        keyHint: "Up to 2 allies"
      },
      {
        title: "Topple the four Realm Rulers",
        body: "Each biome answers to a crowned boss with two distinct phases: Theodore, Reverie, Heathestium, and Glukezy. Break their Sanctum Gate when prepared.",
        keyHint: "4 Rulers"
      },
      {
        title: "Unlock the Custom Class Forge",
        body: "Defeating any Ruler—or finishing a full journey—permanently unlocks the Custom Class Forge across your account (or toggle it early in Milestones & Settings).",
        keyHint: "Account unlock"
      },
      {
        title: "Five active journeys, infinite chronicle",
        body: "Finished or fallen runs move cleanly into your read-only Chronicle so your milestones stay recorded while freeing the slot for a new expedition.",
        keyHint: "5 Active Slots"
      }
    ],
    callout:
      "No email or cloud account is required—everything is stored safely in this browser, so guard your password well."
  }
];

function renderChapterVisual(chapterId: string): string {
  if (chapterId === "explore") {
    return `
      <div class="border border-[#262420] bg-[#08080a] p-4">
        <div class="flex flex-col items-center gap-4 sm:flex-row">
          <svg viewBox="0 0 280 130" class="h-32 w-full max-w-[280px] shrink-0 border border-[#24221e] bg-[#0c0c10]" role="img" aria-label="Shadowcast line of sight diagram">
            <defs>
              <radialGradient id="tut-vis-glow" cx="34%" cy="52%" r="48%">
                <stop offset="0%" stop-color="#c9963b" stop-opacity="0.28" />
                <stop offset="100%" stop-color="#c9963b" stop-opacity="0" />
              </radialGradient>
            </defs>
            <rect width="280" height="130" fill="#09090c" />
            <circle cx="95" cy="68" r="56" fill="url(#tut-vis-glow)" stroke="#c9963b" stroke-opacity="0.45" stroke-dasharray="4 3" />
            <polygon points="154,44 280,10 280,126 154,90" fill="#050507" fill-opacity="0.92" />
            <rect x="148" y="44" width="12" height="46" fill="#2e2a38" stroke="#5b526e" stroke-width="1.5" />
            <rect x="85" y="58" width="20" height="20" fill="#334155" stroke="#ece3d1" stroke-width="1.5" />
            <text x="95" y="71" fill="#f8fafc" font-size="8" font-family="monospace" font-weight="700" text-anchor="middle">YOU</text>
            <circle cx="52" cy="48" r="9" fill="#451a03" stroke="#f59e0b" stroke-width="1.5" />
            <text x="52" y="51" fill="#fde68a" font-size="7" font-family="monospace" font-weight="700" text-anchor="middle">CF</text>
            <text x="216" y="70" fill="#6f685c" font-size="9" font-family="monospace" text-anchor="middle">SHADOWCAST FOG</text>
            <text x="154" y="36" fill="#a8a090" font-size="8" font-family="monospace" text-anchor="middle">WALL</text>
          </svg>
          <div class="space-y-1.5 text-xs text-[#9e9687]">
            <div class="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#c9963b]">Rust Shadowcasting LOS</div>
            <p class="leading-relaxed text-[#c8bfad]">
              Stone walls cast real shadows across the map. Higher <strong class="text-[#ece3d1]">Perception</strong> expands your vision ring so you spot landmarks, hazards, and lurking foes before stepping around a corner.
            </p>
          </div>
        </div>
      </div>`;
  }

  if (chapterId === "combat") {
    return `
      <div class="border border-[#262420] bg-[#08080a] p-4">
        <div class="flex flex-col items-center gap-4 sm:flex-row">
          <svg viewBox="0 0 280 130" class="h-32 w-full max-w-[280px] shrink-0 border border-[#24221e] bg-[#0c0c10]" role="img" aria-label="Aggro ring, AoE telegraph, and rear flank diagram">
            <rect width="280" height="130" fill="#09090c" />
            <circle cx="148" cy="66" r="54" fill="none" stroke="#9f2c2c" stroke-opacity="0.45" stroke-dasharray="4 3" />
            <circle cx="148" cy="66" r="28" fill="#9f2c2c" fill-opacity="0.22" stroke="#f43f5e" stroke-width="1.5" />
            <rect x="138" y="56" width="20" height="20" fill="#4c0519" stroke="#fb7185" stroke-width="1.5" />
            <text x="148" y="69" fill="#ffe4e6" font-size="8" font-family="monospace" font-weight="700" text-anchor="middle">FOE</text>
            <line x1="138" y1="66" x2="112" y2="66" stroke="#fb7185" stroke-width="2" />
            <rect x="192" y="56" width="20" height="20" fill="#334155" stroke="#fde047" stroke-width="1.5" />
            <text x="202" y="69" fill="#fef08a" font-size="8" font-family="monospace" font-weight="700" text-anchor="middle">YOU</text>
            <path d="M 190 66 L 166 66" stroke="#fde047" stroke-width="2" stroke-dasharray="3 2" />
            <text x="82" y="24" fill="#d98a8a" font-size="8" font-family="monospace">AGGRO RING</text>
            <text x="148" y="106" fill="#fda4af" font-size="8" font-family="monospace" text-anchor="middle">AoE TELEGRAPH</text>
            <text x="218" y="46" fill="#fde047" font-size="8" font-family="monospace" text-anchor="middle">FLANK (d12)</text>
          </svg>
          <div class="space-y-1.5 text-xs text-[#9e9687]">
            <div class="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#c9963b]">Aggro, Telegraphs &amp; Flank Angles</div>
            <p class="leading-relaxed text-[#c8bfad]">
              Sidestep crimson <strong class="text-[#f5c2c2]">AoE telegraphs</strong> with <strong class="text-[#ece3d1]">Space (Dash &amp; Guard)</strong>, then slip behind the enemy's facing direction to prime a <strong class="text-[#f0cf88]">True Crit (d12)</strong>.
            </p>
          </div>
        </div>
      </div>`;
  }

  if (chapterId === "dice") {
    return `
      <div class="border border-[#3a342a] bg-[#08080a] p-4 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#c9963b]">Interactive Dice Sandbox</span>
          <span class="font-mono text-[10px] text-[#7c7568]">Try a live roll with real engine math</span>
        </div>
        <div class="flex flex-wrap gap-2">
          <button type="button" data-sandbox-roll="true_crit" class="border border-[#4a3e28] bg-[#14110b] px-2.5 py-1.5 font-mono text-[11px] font-semibold text-[#f0cf88] transition hover:border-[#c9963b]">Roll True Crit (d12)</button>
          <button type="button" data-sandbox-roll="companion_contract" class="border border-[#2b4c3f] bg-[#0c1712] px-2.5 py-1.5 font-mono text-[11px] font-semibold text-[#9de3c6] transition hover:border-[#6ee7b7]">Roll Companion (d20)</button>
          <button type="button" data-sandbox-roll="fate_breach" class="border border-[#3a4d5c] bg-[#0c1217] px-2.5 py-1.5 font-mono text-[11px] font-semibold text-[#b7d3e8] transition hover:border-[#6da0c4]">Roll Fate Breach (d20+d6)</button>
          <button type="button" data-sandbox-roll="relic_awakening" class="border border-[#4a4133] bg-[#141311] px-2.5 py-1.5 font-mono text-[11px] font-semibold text-[#e5dcc8] transition hover:border-[#c9963b]">Roll Relic (d8)</button>
        </div>
        <div data-sandbox-result class="border border-[#24221e] bg-[#0d0d10] px-3.5 py-2.5 font-mono text-xs text-[#a8a090]">
          Click any trigger above to preview a real D&amp;D dice roll and modifier calculation.
        </div>
      </div>`;
  }

  const legendIds = [
    { id: "poi_campfire", label: "Campfire", desc: "Heal & save" },
    { id: "poi_shrine_vitality", label: "Vitality Shrine", desc: "+40 HP" },
    { id: "poi_shrine_fate", label: "Fate Shrine", desc: "d20+d6 disarm" },
    { id: "poi_relic_chest", label: "Relic Chest", desc: "d8 boon" },
    { id: "poi_cursed_altar", label: "Cursed Altar", desc: "d8 bargain" },
    { id: "poi_boss_gate", label: "Boss Gate", desc: "Enter arena" }
  ];

  return `
    <div class="border border-[#262420] bg-[#08080a] p-4">
      <div class="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#c9963b]">World Landmark Legend</div>
      <div class="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        ${legendIds
          .map((item) => {
            const asset = getAsset(item.id);
            return `
              <div class="flex items-center gap-2.5 border border-[#24221e] bg-[#0d0d10] p-2">
                <div class="shrink-0 border border-[#332e26] bg-[#08080a] p-0.5">
                  ${asset ? renderPlaceholderSvg(asset, 24) : ""}
                </div>
                <div class="min-w-0">
                  <div class="truncate font-serif text-xs font-bold text-[#ece3d1]">${escapeHtml(item.label)}</div>
                  <div class="font-mono text-[10px] text-[#8d8577]">${escapeHtml(item.desc)}</div>
                </div>
              </div>`;
          })
          .join("")}
      </div>
    </div>`;
}

function renderChapterBody(chapter: TutorialChapter): string {
  const diceAssets = ["dice_d20", "dice_d12", "dice_d8", "dice_d6"]
    .map((id) => getAsset(id))
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));

  return `
    <div class="space-y-6">
      <div class="flex flex-col gap-3 border-b border-[#262420] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p class="font-mono text-[11px] uppercase tracking-[0.22em] text-[#c9963b]">
            Chapter ${chapter.number} &middot; ${escapeHtml(chapter.subtitle)}
          </p>
          <h3 class="mt-1 font-serif text-2xl font-bold text-[#f3ecdd]">
            ${escapeHtml(chapter.title)}
          </h3>
        </div>
        ${
          chapter.id === "dice"
            ? `<div class="flex items-center gap-2">
                ${diceAssets
                  .map(
                    (die) =>
                      `<div class="flex items-center gap-1.5 border border-[#2d2a24] bg-[#08080a] px-2 py-1">
                        ${renderPlaceholderSvg(die, 18)}
                        <span class="font-mono text-[10px] text-[#d7ccb8]">${escapeHtml(die.placeholder.glyph)}</span>
                      </div>`
                  )
                  .join("")}
              </div>`
            : ""
        }
      </div>

      <p class="max-w-3xl text-sm leading-relaxed text-[#c8bfad]">
        ${escapeHtml(chapter.intro)}
      </p>

      ${renderChapterVisual(chapter.id)}

      <div class="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        ${chapter.points
          .map(
            (point) => `
            <div class="border border-[#262420] bg-[#0a0a0d] p-4">
              <div class="flex items-start justify-between gap-3">
                <h4 class="font-serif text-sm font-bold text-[#ece3d1]">${escapeHtml(point.title)}</h4>
                ${
                  point.keyHint
                    ? `<span class="shrink-0 border border-[#3a342a] bg-[#141311] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#f0cf88]">${escapeHtml(point.keyHint)}</span>`
                    : ""
                }
              </div>
              <p class="mt-2 text-xs leading-relaxed text-[#9e9687]">
                ${escapeHtml(point.body)}
              </p>
            </div>`
          )
          .join("")}
      </div>

      <div class="border-l-2 border-[#c9963b] bg-[#14110b] px-4 py-3 text-xs leading-relaxed text-[#e5dcc8]">
        <span class="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#c9963b]">Traveler's note &middot; </span>
        ${escapeHtml(chapter.callout)}
      </div>
    </div>
  `;
}

export function renderTutorialInteractiveBody(activeIndex = 0): string {
  const safeIndex = Math.max(0, Math.min(TUTORIAL_CHAPTERS.length - 1, activeIndex));
  const chapter = TUTORIAL_CHAPTERS[safeIndex];

  return `
    <div data-tutorial-root class="space-y-6">
      <div class="flex flex-wrap gap-2 border-b border-[#262420] pb-4" role="tablist" aria-label="How to play chapters">
        ${TUTORIAL_CHAPTERS.map((ch, idx) => {
          const active = idx === safeIndex;
          return `
            <button
              type="button"
              role="tab"
              aria-selected="${active}"
              data-tutorial-tab="${idx}"
              class="flex items-center gap-2 border px-3.5 py-2 text-left transition ${
                active
                  ? "border-[#c9963b] bg-[#c9963b]/15 text-[#f3ecdd]"
                  : "border-[#262420] bg-[#0d0d10] text-[#8d8577] hover:border-[#4a4133] hover:text-[#e5dcc8]"
              }"
            >
              <span class="font-mono text-[10px] font-bold ${active ? "text-[#f0cf88]" : "text-[#6f685c]"}">${ch.number}</span>
              <span class="font-serif text-xs font-bold uppercase tracking-[0.12em]">${escapeHtml(ch.title)}</span>
            </button>`;
        }).join("")}
      </div>

      <div data-tutorial-panel>
        ${renderChapterBody(chapter)}
      </div>

      <div class="flex items-center justify-between border-t border-[#262420] pt-4">
        <button
          type="button"
          data-tutorial-prev
          ${safeIndex === 0 ? "disabled" : ""}
          class="border border-[#3a342a] bg-[#0d0d10] px-3.5 py-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#c8bfad] transition hover:border-[#c9963b] hover:text-[#f0cf88] disabled:cursor-not-allowed disabled:opacity-35"
        >
          &larr; Previous
        </button>
        <span data-tutorial-step class="font-mono text-[11px] text-[#8d8577]">
          ${safeIndex + 1} / ${TUTORIAL_CHAPTERS.length}
        </span>
        <button
          type="button"
          data-tutorial-next
          ${safeIndex === TUTORIAL_CHAPTERS.length - 1 ? "disabled" : ""}
          class="border border-[#d9a441] bg-[#c9963b] px-3.5 py-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#08080a] transition hover:bg-[#d8a74c] disabled:cursor-not-allowed disabled:border-[#262420] disabled:bg-[#141311] disabled:text-[#665f54]"
        >
          Next chapter &rarr;
        </button>
      </div>
    </div>
  `;
}

export function wireTutorialContainer(host: HTMLElement, initialIndex = 0): void {
  let currentIndex = Math.max(0, Math.min(TUTORIAL_CHAPTERS.length - 1, initialIndex));

  const sync = (): void => {
    const root = host.querySelector<HTMLElement>("[data-tutorial-root]");
    if (!root) {
      return;
    }
    const panel = root.querySelector<HTMLElement>("[data-tutorial-panel]");
    if (panel) {
      panel.innerHTML = renderChapterBody(TUTORIAL_CHAPTERS[currentIndex]);
    }

    root.querySelectorAll<HTMLButtonElement>("[data-tutorial-tab]").forEach((btn) => {
      const idx = Number(btn.dataset.tutorialTab);
      const active = idx === currentIndex;
      btn.setAttribute("aria-selected", String(active));
      btn.classList.toggle("border-[#c9963b]", active);
      btn.classList.toggle("bg-[#c9963b]/15", active);
      btn.classList.toggle("text-[#f3ecdd]", active);
      btn.classList.toggle("border-[#262420]", !active);
      btn.classList.toggle("bg-[#0d0d10]", !active);
      btn.classList.toggle("text-[#8d8577]", !active);
    });

    const prevBtn = root.querySelector<HTMLButtonElement>("[data-tutorial-prev]");
    const nextBtn = root.querySelector<HTMLButtonElement>("[data-tutorial-next]");
    const stepLabel = root.querySelector<HTMLElement>("[data-tutorial-step]");
    if (prevBtn) {
      prevBtn.disabled = currentIndex === 0;
    }
    if (nextBtn) {
      nextBtn.disabled = currentIndex === TUTORIAL_CHAPTERS.length - 1;
    }
    if (stepLabel) {
      stepLabel.textContent = `${currentIndex + 1} / ${TUTORIAL_CHAPTERS.length}`;
    }
  };

  host.addEventListener("click", (e) => {
    const target = e.target as HTMLElement | null;
    if (!target) {
      return;
    }
    const tabBtn = target.closest<HTMLButtonElement>("[data-tutorial-tab]");
    if (tabBtn) {
      const idx = Number(tabBtn.dataset.tutorialTab);
      if (Number.isInteger(idx) && idx >= 0 && idx < TUTORIAL_CHAPTERS.length) {
        currentIndex = idx;
        sync();
      }
      return;
    }
    if (target.closest("[data-tutorial-prev]") && currentIndex > 0) {
      currentIndex -= 1;
      sync();
      return;
    }
    if (target.closest("[data-tutorial-next]") && currentIndex < TUTORIAL_CHAPTERS.length - 1) {
      currentIndex += 1;
      sync();
      return;
    }
    const rollBtn = target.closest<HTMLButtonElement>("[data-sandbox-roll]");
    if (rollBtn) {
      const trigger = rollBtn.dataset.sandboxRoll as DiceTriggerKind | undefined;
      const resultEl = host.querySelector<HTMLElement>("[data-sandbox-result]");
      if (trigger && resultEl) {
        const seed = ((Date.now() ^ Math.floor(Math.random() * 1_000_000)) >>> 0) || 1;
        const dc = trigger === "true_crit" ? 0 : trigger === "companion_contract" ? 12 : trigger === "fate_breach" ? 11 : 0;
        const mod = trigger === "relic_awakening" ? 0 : 2;
        const outcome = localCombatOracle.rollDiceTrigger({ trigger, seed, modifier: mod, dc });
        const math = `d${outcome.dieSides}(${outcome.rawRoll})${outcome.modifier ? ` + ${outcome.modifier}` : ""} = ${outcome.total}${outcome.dc > 0 ? ` vs DC ${outcome.dc}` : ""}${outcome.bonusRoll !== null && outcome.bonusDieSides !== null ? ` · d${outcome.bonusDieSides}(${outcome.bonusRoll})` : ""}`;
        resultEl.innerHTML = `<span class="font-bold text-[#f0cf88]">${escapeHtml(math)}</span> — <span class="text-[#ece3d1]">${escapeHtml(outcome.summary)}</span>`;
      }
    }
  });
}

export function openTutorialOverlay(onClose?: () => void): () => void {
  const existing = document.getElementById("eunioa-field-guide-modal");
  if (existing) {
    existing.remove();
  }

  const backdrop = document.createElement("div");
  backdrop.id = "eunioa-field-guide-modal";
  backdrop.setAttribute("role", "dialog");
  backdrop.setAttribute("aria-modal", "true");
  backdrop.setAttribute("aria-labelledby", "field-guide-modal-title");
  backdrop.className =
    "fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm";

  backdrop.innerHTML = `
    <div class="relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden border border-[#4a3e28] bg-[#0d0d10] text-[#e5dcc8] shadow-2xl shadow-black/90">
      <div class="h-0.5 w-full bg-gradient-to-r from-transparent via-[#c9963b] to-transparent"></div>
      <div class="flex items-center justify-between gap-4 border-b border-[#262420] px-5 py-4 sm:px-6">
        <div>
          <p class="font-mono text-[10px] uppercase tracking-[0.24em] text-[#c9963b]">Traveler's Field Guide</p>
          <h2 id="field-guide-modal-title" class="mt-0.5 font-serif text-xl font-bold text-[#f3ecdd]">
            How to Play Eunioa
          </h2>
        </div>
        <button
          id="close-field-guide-btn"
          type="button"
          class="border border-[#3a342a] bg-[#08080a] px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#c8bfad] transition hover:border-[#c9963b] hover:text-[#f0cf88]"
        >
          Close [Esc]
        </button>
      </div>
      <div id="field-guide-modal-body" class="overflow-y-auto p-5 sm:p-6">
        ${renderTutorialInteractiveBody(0)}
      </div>
    </div>
  `;

  let closed = false;
  const close = (): void => {
    if (closed) {
      return;
    }
    closed = true;
    window.removeEventListener("keydown", onKeyDown, true);
    backdrop.remove();
    onClose?.();
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.code === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  };

  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) {
      close();
    }
  });
  backdrop.querySelector("#close-field-guide-btn")?.addEventListener("click", close);
  const bodyHost = backdrop.querySelector<HTMLElement>("#field-guide-modal-body");
  if (bodyHost) {
    wireTutorialContainer(bodyHost, 0);
  }

  window.addEventListener("keydown", onKeyDown, true);
  document.body.appendChild(backdrop);
  return close;
}
