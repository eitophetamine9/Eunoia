import { getAsset, renderPlaceholderSvg } from "../assets/manifest.ts";
import { escapeHtml } from "../utils/sanitize.ts";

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
        title: "Read enemy sight & windups",
        body: "Foes only pursue once you cross their sight ring. When a glowing arc gathers around them, step clear or raise your guard before the blow lands.",
        keyHint: "Watch the glow"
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
        body: "Slipping behind a foe or breaking their stance marks them Exposed, unlocking your chance to unleash a devastating critical blow.",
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
        title: "Devastating Critical (d12)",
        body: "Strike an Exposed or flanked enemy with enough Precision and a 12-sided die rolls to multiply your damage and stagger the target.",
        keyHint: "d12 · Flank"
      },
      {
        title: "Ally Oath (d20)",
        body: "Speak with a lone wanderer in the wilds and offer an oath. A 20-sided roll decides whether they swear to fight beside you for the whole journey.",
        keyHint: "d20 · Speak [E]"
      },
      {
        title: "Twist of Fate (d20 + d6)",
        body: "Press F near deadly traps or visit a Shrine of Fate to disarm every hazard in the clearing—or risk a backlash if fortune turns.",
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
