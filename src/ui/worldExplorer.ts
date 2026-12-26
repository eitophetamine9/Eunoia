import {
  getAsset,
  probeSpriteSheet,
  renderPlaceholderSvg,
  type AssetEntry
} from "../assets/manifest.ts";
import type { SfxPlayer } from "../audio/sfx.ts";
import type { AccountRecord, CampaignSlotRecord } from "../auth/types.ts";
import type { CampaignManager } from "../campaign/manager.ts";
import { getBiomeName, getClassName, SKILL_POOL } from "../campaign/roster.ts";
import { escapeHtml } from "../utils/sanitize.ts";
import type { CombatOracle, DiceRollOutcome, WorldGenerator } from "../wasm/bridge.ts";
import { expForNextLevel } from "../world/combatOracle.ts";
import { WorldFxState } from "../world/fx.ts";
import {
  buildActionOutcomeDialogue,
  buildBossAwakeningDialogue,
  buildInteractionDialogue,
  detectInteractionTarget,
  formatInteractionPrompt
} from "../world/dialogue.ts";
import {
  BASIC_STRIKE_STAMINA,
  CHUNK_SIZE,
  DASH_STAMINA_COST,
  PRIMARY_SKILL_STAMINA,
  TACTICAL_SKILL_STAMINA,
  TILE_PX,
  tileKey,
  WorldSimulation,
  worldToChunk
} from "../world/engine.ts";
import { TutorialQuestTracker } from "../world/tutorialQuest.ts";
import { DialogueBoxController } from "./dialogueBox.ts";
import { getBiomeScene } from "./scenes.ts";
import { openTutorialOverlay } from "./tutorial.ts";

export interface WorldExplorerProps {
  account: AccountRecord;
  slot: CampaignSlotRecord;
  manager: CampaignManager;
  worldGenerator: WorldGenerator;
  combatOracle: CombatOracle;
  sfx: SfxPlayer;
  onAccountChanged: (nextAccount: AccountRecord) => void;
  onRunFinished: (
    nextAccount: AccountRecord,
    finalSlot: CampaignSlotRecord,
    outcome: "victory" | "defeat",
    reason: string
  ) => void;
  onExitToHub: (nextAccount: AccountRecord) => void;
}

interface BiomePalette {
  floorA: string;
  floorB: string;
  path: string;
  wall: string;
  wallTop: string;
  mini: string;
}

const BIOME_PALETTES: Record<string, BiomePalette> = {
  biome_ashen_citadel: {
    floorA: "#1b1829",
    floorB: "#211d33",
    path: "#312b4a",
    wall: "#0f0d18",
    wallTop: "#473f66",
    mini: "#6b21a8"
  },
  biome_whispering_glade: {
    floorA: "#0c2620",
    floorB: "#103029",
    path: "#1b4a40",
    wall: "#061713",
    wallTop: "#276659",
    mini: "#0d9488"
  },
  biome_sunken_forge: {
    floorA: "#26140c",
    floorB: "#2f190f",
    path: "#4a2716",
    wall: "#140905",
    wallTop: "#7c3f1d",
    mini: "#c2410c"
  },
  biome_fetid_mire: {
    floorA: "#15210c",
    floorB: "#1b2b10",
    path: "#2d4219",
    wall: "#0b1206",
    wallTop: "#4a6b24",
    mini: "#65a30d"
  }
};

function drawManifestToken(
  ctx: CanvasRenderingContext2D,
  entry: AssetEntry | undefined,
  spriteCache: Map<string, HTMLImageElement | null>,
  cx: number,
  cy: number,
  size: number,
  dimmed = false
): void {
  ctx.save();
  if (dimmed) {
    ctx.globalAlpha = 0.45;
  }

  const sprite = entry ? spriteCache.get(entry.id) : null;
  if (entry && sprite) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      sprite,
      0,
      0,
      entry.frameWidth,
      entry.frameHeight,
      cx - size / 2,
      cy - size / 2,
      size,
      size
    );
    ctx.restore();
    return;
  }

  const bg = entry?.placeholder.bg ?? "#27272a";
  const border = entry?.placeholder.border ?? "#a1a1aa";
  const fg = entry?.placeholder.fg ?? "#f4f4f5";
  const glyph = entry?.placeholder.glyph ?? "?";
  const shape = entry?.placeholder.shape ?? "rounded";
  const half = size / 2;

  ctx.fillStyle = bg;
  ctx.strokeStyle = border;
  ctx.lineWidth = 2;
  ctx.beginPath();

  if (shape === "circle") {
    ctx.arc(cx, cy, half - 1, 0, Math.PI * 2);
  } else if (shape === "diamond") {
    ctx.moveTo(cx, cy - half + 1);
    ctx.lineTo(cx + half - 1, cy);
    ctx.lineTo(cx, cy + half - 1);
    ctx.lineTo(cx - half + 1, cy);
    ctx.closePath();
  } else if (shape === "hex") {
    for (let i = 0; i < 6; i += 1) {
      const a = (Math.PI / 3) * i;
      const px = cx + (half - 1) * Math.cos(a);
      const py = cy + (half - 1) * Math.sin(a);
      if (i === 0) {
        ctx.moveTo(px, py);
      } else {
        ctx.lineTo(px, py);
      }
    }
    ctx.closePath();
  } else {
    ctx.rect(cx - half + 1, cy - half + 1, size - 2, size - 2);
  }

  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = fg;
  ctx.font = `700 ${Math.max(8, Math.floor(size * 0.34))}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(glyph, cx, cy + 0.5);
  ctx.restore();
}

function renderDiceBannerHtml(outcome: DiceRollOutcome): string {
  const mainDie = getAsset(outcome.dieAssetId);
  const bonusDie = outcome.bonusDieSides ? getAsset(`dice_d${outcome.bonusDieSides}`) : undefined;
  const tierColors =
    outcome.tier === "critical_success"
      ? "border-[#c9963b] bg-[#141009]/95 text-[#f3ecdd]"
      : outcome.tier === "success"
        ? "border-[#3d8b6e] bg-[#0a1410]/95 text-[#d7efe4]"
        : outcome.tier === "partial"
          ? "border-[#4c6f8c] bg-[#0b1117]/95 text-[#d8e6f2]"
          : "border-[#9f2c2c] bg-[#180b0c]/95 text-[#f2c6c6]";

  const triggerLabel = outcome.trigger.replaceAll("_", " ").toUpperCase();
  const mathDetail = `d${outcome.dieSides}(${outcome.rawRoll})${
    outcome.modifier !== 0 ? ` + ${outcome.modifier}` : ""
  } = ${outcome.total}${outcome.dc > 0 ? ` vs DC ${outcome.dc}` : ""}${
    outcome.bonusRoll !== null && outcome.bonusDieSides !== null
      ? ` · d${outcome.bonusDieSides}(${outcome.bonusRoll})`
      : ""
  }`;

  return `
    <div class="flex items-center gap-3.5 border px-4 py-3 shadow-2xl shadow-black/80 backdrop-blur ${tierColors}">
      <div class="eunioa-die-spin flex shrink-0 items-center gap-1.5 border border-white/10 bg-[#08080a] p-1">
        ${mainDie ? renderPlaceholderSvg(mainDie, 32) : ""}
        ${bonusDie ? renderPlaceholderSvg(bonusDie, 22) : ""}
      </div>
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-2">
          <span class="font-serif text-[11px] font-bold tracking-[0.16em] uppercase text-[#f0cf88]">${escapeHtml(triggerLabel)}</span>
          <span class="border border-white/10 bg-black/50 px-1.5 py-0.5 font-mono text-[10px] font-bold">${escapeHtml(mathDetail)}</span>
        </div>
        <p class="mt-1 text-xs leading-snug opacity-90">${escapeHtml(outcome.summary)}</p>
      </div>
    </div>
  `;
}

export function mountWorldExplorer(container: HTMLElement, props: WorldExplorerProps): () => void {
  let account = props.account;
  const sim = new WorldSimulation(props.slot, props.worldGenerator, props.combatOracle);
  const fx = new WorldFxState();
  const tutorialQuest = new TutorialQuestTracker(
    props.account.username,
    sim.playerX,
    sim.playerY,
    typeof window !== "undefined" ? window.localStorage : null
  );
  const spriteCache = new Map<string, HTMLImageElement | null>();
  const reducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

  const preloadIds = [
    props.slot.raceId,
    "boss_theodore",
    "boss_reverie",
    "boss_heathestium",
    "boss_glukezy",
    "enemy_ash_cultist",
    "enemy_hollow_sentinel",
    "enemy_veil_stalker",
    "enemy_dusk_archer",
    "enemy_iron_husk",
    "enemy_forge_golem",
    "enemy_bog_raider",
    "enemy_hex_totem_bearer",
    "companion_oathbound_knight",
    "companion_moon_hound",
    "companion_runesmith_apprentice",
    "companion_bog_wisp",
    "hazard_void_sigil",
    "hazard_briar_snare",
    "hazard_molten_fissure",
    "hazard_hex_miasma",
    "hazard_spike_trap",
    "poi_shrine_vitality",
    "poi_shrine_fate",
    "poi_cursed_altar",
    "poi_relic_chest",
    "poi_campfire",
    "poi_boss_gate"
  ];
  for (const id of preloadIds) {
    const entry = getAsset(id);
    if (entry) {
      void probeSpriteSheet(entry).then((img) => {
        spriteCache.set(id, img);
      });
    }
  }

  const primarySkillName =
    SKILL_POOL.find((s) => s.id === sim.primarySkillId)?.name ?? "Primary Skill";
  const tacticalSkillName =
    SKILL_POOL.find((s) => s.id === sim.tacticalSkillId)?.name ?? "Tactical Skill";

  let drawerOpen = window.innerWidth >= 1024;
  let guideOpen = false;
  let closeGuideOverlay: (() => void) | null = null;
  let lastSavedLabel = "Saved";
  let lastAutoSaveMs = performance.now();
  let lastRenderedDiceMs = 0;
  let prevHp = sim.slot.stats.hp;
  let prevLevel = sim.slot.level;
  let prevBossId: string | null = null;
  const hudCache = {
    biome: "",
    coords: "",
    compass: "",
    hp: "",
    st: "",
    prompt: "__init__",
    interactLabel: ""
  };
  let cameraX = sim.playerX * TILE_PX;
  let cameraY = sim.playerY * TILE_PX;
  let rafId = 0;
  let lastFrameMs = performance.now();

  const keysDown = new Set<string>();
  let joyVecX = 0;
  let joyVecY = 0;
  let joyAnchorX = 0;
  let joyAnchorY = 0;
  let activePointerId: number | null = null;
  let swipeStartX = 0;
  let swipeStartY = 0;
  let swipePointerId: number | null = null;

  const pulseHaptic = (pattern: number | number[]): void => {
    if (!reducedMotion && typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(pattern);
    }
  };

  container.innerHTML = `
    <div class="flex h-[100dvh] flex-col overflow-hidden bg-[#08080a] text-[#e5dcc8] select-none">
      <header class="eunioa-safe-top eunioa-safe-x z-20 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#262420] bg-[#08080a]/95 pb-2.5 sm:px-4">
        <div class="flex min-w-0 items-center gap-3">
          <button
            id="world-exit-btn"
            type="button"
            class="shrink-0 border border-[#3a342a] bg-[#0d0d10] px-2.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#c8bfad] transition hover:border-[#c9963b] hover:text-[#f0cf88]"
          >
            &larr; Archive
          </button>
          <div class="min-w-0">
            <div class="flex items-center gap-2">
              <span class="truncate font-serif text-sm font-bold text-[#f3ecdd]">${escapeHtml(props.slot.campaignName)}</span>
              <span id="hud-biome" class="border border-[#332e26] bg-[#12110e] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#c9963b]">
                ${escapeHtml(getBiomeName(sim.currentBiome))}
              </span>
            </div>
            <div class="flex flex-wrap items-center gap-x-2.5 text-[11px] text-[#9e9687]">
              <span id="hud-level">${escapeHtml(getClassName(props.slot.classId, props.slot.customClass))} Lv ${sim.slot.level}</span>
              <span id="hud-coords" class="font-mono">(${Math.floor(sim.playerX)}, ${Math.floor(sim.playerY)})</span>
              <span id="hud-compass" class="font-mono text-[#c9963b]"></span>
              <span class="hidden font-mono text-[#6f685c] sm:inline">Seed #${props.slot.seed}</span>
            </div>
          </div>
        </div>

        <div class="flex items-center gap-2.5">
          <div class="flex items-center gap-2.5 text-[11px]">
            <div class="w-24 sm:w-28">
              <div class="flex justify-between font-mono text-[10px] text-[#d98a8a]">
                <span>HP</span>
                <span id="hud-hp-text">${sim.slot.stats.hp}/${sim.slot.stats.maxHp}</span>
              </div>
              <div class="relative mt-0.5 h-1.5 overflow-hidden border border-[#2d2020] bg-[#140e0e]">
                <div id="hud-hp-ghost" class="eunioa-ghost-bar absolute inset-y-0 left-0 bg-[#f0cf88]/65" style="width: 100%"></div>
                <div id="hud-hp-bar" class="relative h-full bg-[#a83232] transition-all duration-150" style="width: 100%"></div>
              </div>
            </div>
            <div class="w-24 sm:w-28">
              <div class="flex justify-between font-mono text-[10px] text-[#d4b06a]">
                <span>ST</span>
                <span id="hud-st-text">${sim.slot.stats.stamina}/${sim.slot.stats.maxStamina}</span>
              </div>
              <div class="mt-0.5 h-1.5 border border-[#2d281c] bg-[#14120c]">
                <div id="hud-st-bar" class="h-full bg-[#c9963b] transition-all" style="width: 100%"></div>
              </div>
            </div>
          </div>

          <span id="hud-save-status" class="hidden border border-[#253b31] bg-[#0c1611] px-2 py-0.5 font-mono text-[10px] text-[#7cc4a6] md:inline">
            ${lastSavedLabel}
          </span>

          <button
            id="conclude-victory-btn"
            type="button"
            class="${
              sim.slot.bossesDefeated.length > 0 ? "inline-flex" : "hidden"
            } border border-[#d9a441] bg-[#c9963b] px-2.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#08080a] transition hover:bg-[#d8a74c]"
          >
            Claim victory
          </button>

          <button
            id="world-guide-btn"
            type="button"
            class="border border-[#c9963b]/60 bg-[#14110b] px-2.5 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#f0cf88] transition hover:bg-[#c9963b] hover:text-[#08080a]"
          >
            Guide [H]
          </button>

          <button
            id="toggle-sfx-btn"
            type="button"
            aria-pressed="${!props.sfx.isMuted()}"
            class="border border-[#332e26] bg-[#0d0d10] px-2.5 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#c8bfad] transition hover:border-[#c9963b]"
          >
            ${props.sfx.isMuted() ? "Sound Off" : "Sound On"}
          </button>

          <button
            id="toggle-drawer-btn"
            type="button"
            class="border border-[#332e26] bg-[#0d0d10] px-2.5 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#c8bfad] transition hover:border-[#c9963b]"
          >
            Chronicle
          </button>
        </div>
      </header>

      <div class="relative flex min-h-0 flex-1 overflow-hidden">
        <div id="world-viewport" class="relative flex-1 overflow-hidden bg-[#08080a]">
          <canvas id="world-canvas" class="block h-full w-full cursor-crosshair"></canvas>

          <div
            id="low-hp-vignette"
            aria-hidden="true"
            class="eunioa-low-hp-vignette pointer-events-none absolute inset-0 z-10 hidden"
          ></div>

          <div
            id="biome-entry-banner"
            aria-live="polite"
            class="pointer-events-none absolute top-16 left-1/2 z-20 hidden -translate-x-1/2 text-center"
          ></div>

          <div
            id="tutorial-quest-banner"
            class="pointer-events-auto absolute top-3 left-3 z-20 hidden w-[calc(100%-8.5rem)] max-w-xs border border-[#4a3e28] bg-[#0d0d10]/94 p-3 shadow-xl shadow-black/80 backdrop-blur"
          ></div>

          <div
            id="boss-hud-bar"
            class="pointer-events-none absolute top-3 left-1/2 z-20 hidden w-[92%] max-w-xl -translate-x-1/2 border border-[#5c2525] bg-[#0d090a]/95 px-4 py-3 shadow-2xl shadow-black/85 backdrop-blur"
          >
            <div class="flex items-center justify-between gap-2">
              <span id="boss-hud-name" class="font-serif text-sm font-bold tracking-wide text-[#f3ecdd]"></span>
              <span id="boss-hud-phase" class="border border-[#c9963b]/50 bg-[#181209] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#f0cf88]"></span>
            </div>
            <div class="relative mt-2 h-2 overflow-hidden border border-[#3a1d1d] bg-[#170c0c]">
              <div id="boss-hud-ghost" class="eunioa-ghost-bar absolute inset-y-0 left-0 bg-[#f0cf88]/70" style="width: 100%"></div>
              <div id="boss-hud-fill" class="relative h-full bg-gradient-to-r from-[#8c1d1d] via-[#b83227] to-[#c9963b] transition-all duration-150" style="width: 100%"></div>
            </div>
            <div id="boss-hud-hp" class="mt-1 text-right font-mono text-[10px] text-[#d9a6a6]"></div>
          </div>

          <div
            id="dice-banner"
            role="status"
            aria-live="polite"
            class="pointer-events-none absolute top-24 left-1/2 z-20 hidden w-[92%] max-w-md -translate-x-1/2"
          ></div>

          <div
            id="poi-prompt"
            role="status"
            aria-live="polite"
            class="pointer-events-none absolute top-40 left-1/2 hidden -translate-x-1/2 border border-[#c9963b]/60 bg-[#0d0d10]/95 px-3.5 py-1.5 font-mono text-xs font-semibold text-[#f0cf88] shadow-lg"
          ></div>

          <div
            id="dialogue-box-host"
            class="pointer-events-none absolute inset-x-3 bottom-24 z-30 hidden sm:inset-x-6 lg:bottom-16"
          ></div>

          <div class="pointer-events-none absolute bottom-3 left-4 hidden border border-[#262420] bg-[#08080a]/85 px-3 py-1.5 font-mono text-[11px] text-[#8d8577] lg:block">
            <span class="text-[#ece3d1]">WASD</span> Move &middot;
            <span class="text-[#ece3d1]">Click/J</span> Strike &middot;
            <span class="text-[#ece3d1]">1/2</span> Skills &middot;
            <span class="text-[#ece3d1]">Space</span> Dash &middot;
            <span class="text-[#ece3d1]">E</span> Speak / Inspect &middot;
            <span class="text-[#ece3d1]">F</span> Fate &middot;
            <span class="text-[#ece3d1]">H</span> Guide
          </div>

          <div class="eunioa-safe-bottom eunioa-safe-x pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-2 lg:bottom-2">
            <div
              id="joystick-zone"
              class="pointer-events-auto relative flex h-36 w-36 touch-none items-end justify-start sm:h-40 sm:w-40 lg:hidden"
              aria-label="Floating movement touch zone"
            >
              <div
                id="virtual-joystick"
                class="pointer-events-none relative flex h-28 w-28 items-center justify-center rounded-full border border-[#3a342a] bg-[#0d0d10]/75 opacity-80 shadow-xl backdrop-blur transition-opacity sm:h-32 sm:w-32"
              >
                <span class="pointer-events-none absolute top-2 font-mono text-[10px] font-bold text-[#7c7568]">N</span>
                <span class="pointer-events-none absolute bottom-2 font-mono text-[10px] font-bold text-[#7c7568]">S</span>
                <span class="pointer-events-none absolute left-2.5 font-mono text-[10px] font-bold text-[#7c7568]">W</span>
                <span class="pointer-events-none absolute right-2.5 font-mono text-[10px] font-bold text-[#7c7568]">E</span>
                <div
                  id="joystick-puck"
                  class="pointer-events-none h-11 w-11 rounded-full border-2 border-[#c9963b] bg-[#c9963b]/25 shadow-md"
                ></div>
              </div>
            </div>

            <div class="pointer-events-auto ml-auto grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap sm:items-center sm:justify-end sm:gap-2">
              <button
                id="btn-strike"
                type="button"
                class="min-h-11 touch-manipulation border border-[#9f2c2c] bg-[#1e0c0d]/95 px-3 py-2 font-mono text-xs font-bold uppercase tracking-wider text-[#f5c2c2] shadow-lg transition hover:border-[#d9534f] active:scale-95 disabled:opacity-35"
              >
                Strike [J]
              </button>
              <button
                id="btn-skill-1"
                type="button"
                class="min-h-11 touch-manipulation border border-[#c9963b]/60 bg-[#14110b]/95 px-2.5 py-2 font-mono text-xs font-semibold text-[#f0cf88] shadow-lg transition hover:border-[#c9963b] active:scale-95 disabled:opacity-35"
              >
                1: ${escapeHtml(primarySkillName)}
              </button>
              <button
                id="btn-skill-2"
                type="button"
                class="min-h-11 touch-manipulation border border-[#4a4133] bg-[#111012]/95 px-2.5 py-2 font-mono text-xs font-semibold text-[#d7ccb8] shadow-lg transition hover:border-[#c9963b] active:scale-95 disabled:opacity-35"
              >
                2: ${escapeHtml(tacticalSkillName)}
              </button>
              <button
                id="btn-dash"
                type="button"
                class="min-h-11 touch-manipulation border border-[#3a4d5c] bg-[#0c1217]/95 px-2.5 py-2 font-mono text-xs font-bold uppercase tracking-wider text-[#b7d3e8] shadow-lg transition hover:border-[#6da0c4] active:scale-95 disabled:opacity-35"
              >
                Dash
              </button>
              <button
                id="btn-interact"
                type="button"
                class="min-h-11 touch-manipulation border border-[#3d8b6e]/70 bg-[#0b1712]/95 px-2.5 py-2 font-mono text-xs font-bold uppercase tracking-wider text-[#9de3c6] shadow-lg transition hover:border-[#6ee7b7] active:scale-95 disabled:opacity-35"
              >
                Inspect [E]
              </button>
              <button
                id="btn-fate"
                type="button"
                class="min-h-11 touch-manipulation border border-[#c9963b]/70 bg-[#171209]/95 px-2.5 py-2 font-mono text-xs font-bold uppercase tracking-wider text-[#f0cf88] shadow-lg transition hover:border-[#e6b95c] active:scale-95 disabled:opacity-35"
              >
                Fate [F]
              </button>
            </div>
          </div>
        </div>

        <aside
          id="event-drawer"
          class="${
            drawerOpen ? "flex" : "hidden"
          } absolute inset-y-0 right-0 z-20 w-72 flex-col border-l border-[#262420] bg-[#0b0b0e]/95 backdrop-blur lg:static lg:w-80"
        >
          <div class="flex items-center justify-between border-b border-[#262420] px-4 py-3">
            <span class="font-serif text-xs font-bold uppercase tracking-[0.18em] text-[#c9963b]">Expedition chronicle</span>
            <button
              id="close-drawer-btn"
              type="button"
              class="font-mono text-[11px] uppercase text-[#8d8577] transition hover:text-[#ece3d1]"
            >
              Close
            </button>
          </div>
          <div class="space-y-1.5 border-b border-[#262420] bg-[#09090c] px-4 py-3 text-[11px] text-[#9e9687]">
            <div class="flex justify-between">
              <span>EXP / Next Lv</span>
              <span id="drawer-exp" class="font-mono text-[#ece3d1]">${sim.slot.exp} / ${expForNextLevel(sim.slot.level)}</span>
            </div>
            <div class="flex justify-between">
              <span>ATK / AR / CRIT</span>
              <span id="drawer-combat-stats" class="font-mono text-[#ece3d1]">${sim.slot.stats.attack} / ${sim.slot.stats.armor} / ${sim.slot.stats.critSetup}</span>
            </div>
            <div class="flex justify-between">
              <span>Companions</span>
              <span id="drawer-companions" class="font-mono text-[#6ee7b7]">${sim.slot.companions.length} / 2</span>
            </div>
          </div>
          <ul id="event-log-list" class="flex-1 space-y-2 overflow-y-auto p-3 text-xs"></ul>
        </aside>
      </div>
    </div>
  `;

  const canvas = container.querySelector<HTMLCanvasElement>("#world-canvas")!;
  const viewport = container.querySelector<HTMLElement>("#world-viewport")!;
  const ctx = canvas.getContext("2d")!;
  const biomeEl = container.querySelector<HTMLElement>("#hud-biome")!;
  const levelEl = container.querySelector<HTMLElement>("#hud-level")!;
  const coordsEl = container.querySelector<HTMLElement>("#hud-coords")!;
  const compassEl = container.querySelector<HTMLElement>("#hud-compass")!;
  const concludeBtn = container.querySelector<HTMLButtonElement>("#conclude-victory-btn")!;
  const bossHudBar = container.querySelector<HTMLElement>("#boss-hud-bar")!;
  const bossHudName = container.querySelector<HTMLElement>("#boss-hud-name")!;
  const bossHudPhase = container.querySelector<HTMLElement>("#boss-hud-phase")!;
  const bossHudGhost = container.querySelector<HTMLElement>("#boss-hud-ghost")!;
  const bossHudFill = container.querySelector<HTMLElement>("#boss-hud-fill")!;
  const bossHudHp = container.querySelector<HTMLElement>("#boss-hud-hp")!;
  const hpTextEl = container.querySelector<HTMLElement>("#hud-hp-text")!;
  const hpGhostEl = container.querySelector<HTMLElement>("#hud-hp-ghost")!;
  const hpBarEl = container.querySelector<HTMLElement>("#hud-hp-bar")!;
  const stTextEl = container.querySelector<HTMLElement>("#hud-st-text")!;
  const stBarEl = container.querySelector<HTMLElement>("#hud-st-bar")!;
  const saveStatusEl = container.querySelector<HTMLElement>("#hud-save-status")!;
  const lowHpVignetteEl = container.querySelector<HTMLElement>("#low-hp-vignette")!;
  const biomeBannerEl = container.querySelector<HTMLElement>("#biome-entry-banner")!;
  const tutorialBannerEl = container.querySelector<HTMLElement>("#tutorial-quest-banner")!;
  const poiPromptEl = container.querySelector<HTMLElement>("#poi-prompt")!;
  const dialogueHostEl = container.querySelector<HTMLElement>("#dialogue-box-host")!;
  const diceBannerEl = container.querySelector<HTMLElement>("#dice-banner")!;
  const strikeBtn = container.querySelector<HTMLButtonElement>("#btn-strike")!;
  const skill1Btn = container.querySelector<HTMLButtonElement>("#btn-skill-1")!;
  const skill2Btn = container.querySelector<HTMLButtonElement>("#btn-skill-2")!;
  const dashBtn = container.querySelector<HTMLButtonElement>("#btn-dash")!;
  const interactBtn = container.querySelector<HTMLButtonElement>("#btn-interact")!;
  const fateBtn = container.querySelector<HTMLButtonElement>("#btn-fate")!;
  const drawerEl = container.querySelector<HTMLElement>("#event-drawer")!;
  const logListEl = container.querySelector<HTMLUListElement>("#event-log-list")!;
  const drawerExpEl = container.querySelector<HTMLElement>("#drawer-exp")!;
  const drawerCombatStatsEl = container.querySelector<HTMLElement>("#drawer-combat-stats")!;
  const drawerCompanionsEl = container.querySelector<HTMLElement>("#drawer-companions")!;
  const joystickZoneEl = container.querySelector<HTMLElement>("#joystick-zone")!;
  const joystickEl = container.querySelector<HTMLElement>("#virtual-joystick")!;
  const puckEl = container.querySelector<HTMLElement>("#joystick-puck")!;

  let biomeBannerTimerId: number | null = null;
  const showBiomeEntryBanner = (biomeId: string): void => {
    const scene = getBiomeScene(biomeId);
    if (biomeBannerTimerId !== null) {
      window.clearTimeout(biomeBannerTimerId);
      biomeBannerTimerId = null;
    }
    biomeBannerEl.classList.remove("hidden", "eunioa-biome-banner");
    biomeBannerEl.innerHTML = `
      <div class="px-6 py-2">
        <div class="font-serif text-xl font-bold uppercase tracking-[0.24em] text-[#f3ecdd] drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)] sm:text-2xl">
          ${escapeHtml(scene.biomeName)}
        </div>
        <div class="mx-auto my-1.5 h-px w-40 bg-gradient-to-r from-transparent via-[#c9963b] to-transparent"></div>
        <div class="font-mono text-[10px] uppercase tracking-[0.22em] text-[#c9963b]">
          Domain of ${escapeHtml(scene.bossName.split(" ")[0])}
        </div>
      </div>
    `;
    void biomeBannerEl.offsetWidth;
    biomeBannerEl.classList.add("eunioa-biome-banner");
    biomeBannerTimerId = window.setTimeout(() => {
      biomeBannerEl.classList.add("hidden");
      biomeBannerEl.classList.remove("eunioa-biome-banner");
      biomeBannerTimerId = null;
    }, 2850);
  };

  const syncLogDom = (): void => {
    levelEl.textContent = `${getClassName(props.slot.classId, props.slot.customClass)} Lv ${sim.slot.level}`;
    drawerExpEl.textContent = `${sim.slot.exp} / ${expForNextLevel(sim.slot.level)}`;
    drawerCombatStatsEl.textContent = `${sim.slot.stats.attack} / ${sim.slot.stats.armor} / ${sim.slot.stats.critSetup}`;
    drawerCompanionsEl.textContent = `${sim.slot.companions.length} / 2`;
    logListEl.innerHTML = sim.eventLog
      .map((entry) => {
        const tone =
          entry.kind === "dice"
            ? "border-l-2 border-[#c9963b] bg-[#141009] text-[#f0cf88]"
            : entry.kind === "combat"
              ? "border-l-2 border-[#b45309] bg-[#140e0a] text-[#e6c4a8]"
              : entry.kind === "hazard"
                ? "border-l-2 border-[#9f2c2c] bg-[#180c0d] text-[#f0b9b9]"
                : entry.kind === "discovery"
                  ? "border-l-2 border-[#d4b06a] bg-[#12100b] text-[#ece3d1]"
                  : entry.kind === "save"
                    ? "border-l-2 border-[#3d8b6e] bg-[#0b1510] text-[#b4e3cf]"
                    : "border-l-2 border-[#332e26] bg-[#0e0e12] text-[#a8a090]";
        return `<li class="px-2.5 py-2 leading-relaxed ${tone}">${escapeHtml(entry.text)}</li>`;
      })
      .join("");
  };

  const persistAutoSave = (): void => {
    const res = props.manager.saveCampaignProgress(account, sim.snapshotSlot());
    if (res.ok) {
      account = res.account;
      sim.dirty = false;
      props.onAccountChanged(account);
      const timeLabel = new Date().toLocaleTimeString(undefined, {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
      });
      lastSavedLabel = `Saved ${timeLabel}`;
      saveStatusEl.textContent = lastSavedLabel;
    }
  };

  const syncTutorialDom = (): void => {
    const step = tutorialQuest.getCurrentStep();
    if (!step) {
      tutorialBannerEl.classList.add("hidden");
      tutorialBannerEl.innerHTML = "";
      return;
    }
    const doneCount = tutorialQuest.getCompletedCount();
    const total = tutorialQuest.getTotalSteps();
    tutorialBannerEl.classList.remove("hidden");
    tutorialBannerEl.innerHTML = `
      <div class="flex items-center justify-between gap-2">
        <span class="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#c9963b]">
          Guided Tutorial · ${doneCount + 1}/${total}
        </span>
        <button
          type="button"
          data-skip-tutorial
          class="font-mono text-[10px] uppercase tracking-wider text-[#8d8577] transition hover:text-[#ece3d1]"
        >
          Skip
        </button>
      </div>
      <div class="mt-1.5 flex gap-1">
        ${Array.from({ length: total })
          .map(
            (_, idx) =>
              `<span class="h-1 flex-1 ${
                idx < doneCount ? "bg-[#3d8b6e]" : idx === doneCount ? "bg-[#c9963b]" : "bg-[#24221e]"
              }"></span>`
          )
          .join("")}
      </div>
      <div class="mt-2 flex items-baseline justify-between gap-2">
        <span class="font-serif text-xs font-bold text-[#f3ecdd]">${escapeHtml(step.title)}</span>
        <span class="shrink-0 border border-[#3a342a] bg-[#14110b] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#f0cf88]">${escapeHtml(step.keyBadge)}</span>
      </div>
      <p class="mt-1 text-[11px] leading-snug text-[#a8a090]">${escapeHtml(step.hint)}</p>
    `;
    tutorialBannerEl.querySelector("[data-skip-tutorial]")?.addEventListener("click", () => {
      tutorialQuest.skip();
      syncTutorialDom();
    });
  };

  const handleTutorialProgress = (res: { stepCompleted: { title: string } | null; allDone: boolean }): void => {
    if (!res.stepCompleted) {
      return;
    }
    if (res.allDone) {
      sim.slot.exp += 35;
      sim.dirty = true;
      props.sfx.play("victory");
      fx.addFloatingText(sim.playerX, sim.playerY - 1.0, "TUTORIAL COMPLETE! +35 EXP", "#fde047", 1.2);
      sim.pushLog("discovery", "Guided Tutorial completed (+35 EXP).");
      persistAutoSave();
      syncLogDom();
    } else {
      props.sfx.play("levelUp");
      fx.addFloatingText(sim.playerX, sim.playerY - 0.9, `DONE: ${res.stepCompleted.title}`, "#6ee7b7", 1.05);
    }
    syncTutorialDom();
  };

  const executeWorldInteraction = () => {
    const beforeHp = sim.slot.stats.hp;
    const beforeBoss = sim.activeBoss;
    const nearbyBefore = sim.findNearestPoi();
    const outcome = sim.interactNearestPoi();
    if (outcome.interacted && nearbyBefore?.poi.kind === "campfire") {
      handleTutorialProgress(tutorialQuest.recordEvent("campfire"));
    }
    if (outcome.diceOutcome) {
      props.sfx.play("dice");
    } else if (sim.slot.stats.hp > beforeHp) {
      props.sfx.play("heal");
      fx.addFloatingText(sim.playerX, sim.playerY - 0.6, `+${sim.slot.stats.hp - beforeHp} HP`, "#6ee7b7");
    }
    if (!beforeBoss && sim.activeBoss) {
      props.sfx.play("bossRoar");
      pulseHaptic([30, 20, 40]);
      fx.triggerShake(7, 0.35, reducedMotion);
      fx.addFloatingText(sim.activeBoss.x, sim.activeBoss.y - 0.8, sim.activeBoss.spec.name, "#fda4af", 1.15);
    }
    if (outcome.shouldSave) {
      persistAutoSave();
    }
    syncLogDom();
    return { outcome, awakenedBoss: !beforeBoss ? sim.activeBoss : null };
  };

  const triggerFate = () => {
    const res = sim.performFateOverride();
    if (res.triggered) {
      props.sfx.play("dice");
      fx.triggerShake(4, 0.2, reducedMotion);
    }
    if (res.shouldSave) {
      persistAutoSave();
    }
    syncLogDom();
    return res;
  };

  const dialogue = new DialogueBoxController({
    host: dialogueHostEl,
    sfx: props.sfx,
    reducedMotion,
    onVisibilityChange: (open) => {
      if (open) {
        keysDown.clear();
      }
    },
    onAction: (choice, page) => {
      if (choice.action === "interact_poi") {
        const { outcome, awakenedBoss } = executeWorldInteraction();
        if (awakenedBoss) {
          return buildBossAwakeningDialogue(awakenedBoss);
        }
        return buildActionOutcomeDialogue(
          page.speaker,
          outcome.diceOutcome ? "Result of Fate" : "Outcome",
          outcome.diceOutcome ? outcome.diceOutcome.dieAssetId : page.assetId,
          page.voice,
          outcome.message
        );
      }
      if (choice.action === "fate_override") {
        const res = triggerFate();
        const message = res.outcome
          ? res.outcome.summary
          : "The ground settles; no active traps remain within reach.";
        return buildActionOutcomeDialogue(
          page.speaker,
          "Twist of Fate",
          res.outcome ? res.outcome.dieAssetId : page.assetId,
          "shrine",
          message
        );
      }
      return null;
    }
  });

  const triggerInteract = (): void => {
    if (dialogue.isOpen()) {
      return;
    }
    const target = detectInteractionTarget(sim);
    const script = buildInteractionDialogue(sim, target);
    props.sfx.play("uiSelect");
    dialogue.openScript(script);
    handleTutorialProgress(tutorialQuest.recordEvent("dialogue"));
  };

  const triggerBasicStrike = (): void => {
    const res = sim.performBasicStrike();
    if (res.hit) {
      props.sfx.play(res.trueCrit ? "crit" : "strike");
      if (res.trueCrit) {
        fx.triggerShake(6, 0.24, reducedMotion);
        pulseHaptic([18, 22, 28]);
      }
      fx.addFloatingText(
        sim.playerX + sim.facingX * 1.1,
        sim.playerY + sim.facingY * 1.1 - 0.5,
        res.trueCrit ? `CRIT -${res.damage}!` : `-${res.damage}`,
        res.trueCrit ? "#fde047" : "#f8fafc",
        res.trueCrit ? 1.25 : 1
      );
      handleTutorialProgress(tutorialQuest.recordEvent("strike"));
    }
    syncLogDom();
  };

  const triggerPrimarySkill = (): void => {
    const res = sim.performPrimarySkill();
    if (res.hit) {
      props.sfx.play(res.trueCrit ? "crit" : "strike");
      fx.triggerShake(res.trueCrit ? 7 : 3.5, 0.22, reducedMotion);
      fx.addFloatingText(
        sim.playerX + sim.facingX * 1.2,
        sim.playerY + sim.facingY * 1.2 - 0.6,
        res.trueCrit ? `CRIT -${res.damage}!` : `-${res.damage}`,
        res.trueCrit ? "#fde047" : "#fb923c",
        res.trueCrit ? 1.3 : 1.1
      );
      handleTutorialProgress(tutorialQuest.recordEvent("strike"));
    }
    syncLogDom();
  };

  const triggerTacticalSkill = (): void => {
    if (sim.performTacticalSkill()) {
      props.sfx.play("dash");
      fx.addFloatingText(sim.playerX, sim.playerY - 0.7, "GUARD", "#93c5fd");
      syncLogDom();
    }
  };

  const updateDrawerVisibility = (): void => {
    drawerEl.classList.toggle("hidden", !drawerOpen);
    drawerEl.classList.toggle("flex", drawerOpen);
    resizeCanvas();
  };

  const resizeCanvas = (): void => {
    const rect = viewport.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const openGuide = (): void => {
    if (guideOpen) {
      return;
    }
    guideOpen = true;
    keysDown.clear();
    closeGuideOverlay = openTutorialOverlay(() => {
      guideOpen = false;
      closeGuideOverlay = null;
    });
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (code === "KeyH" || (code === "Slash" && e.shiftKey)) {
      e.preventDefault();
      if (guideOpen) {
        closeGuideOverlay?.();
      } else {
        openGuide();
      }
      return;
    }
    if (guideOpen) {
      return;
    }
    if (dialogue.handleKeyDown(e)) {
      return;
    }
    if (
      code === "KeyW" ||
      code === "KeyA" ||
      code === "KeyS" ||
      code === "KeyD" ||
      code === "ArrowUp" ||
      code === "ArrowDown" ||
      code === "ArrowLeft" ||
      code === "ArrowRight"
    ) {
      e.preventDefault();
      keysDown.add(code);
    } else if (code === "Space") {
      e.preventDefault();
      if (sim.triggerDashGuard()) {
        props.sfx.play("dash");
        handleTutorialProgress(tutorialQuest.recordEvent("dash"));
        syncLogDom();
      }
    } else if (code === "KeyJ") {
      e.preventDefault();
      triggerBasicStrike();
    } else if (code === "Digit1") {
      e.preventDefault();
      triggerPrimarySkill();
    } else if (code === "Digit2") {
      e.preventDefault();
      triggerTacticalSkill();
    } else if (code === "KeyE") {
      e.preventDefault();
      triggerInteract();
    } else if (code === "KeyF") {
      e.preventDefault();
      triggerFate();
    }
  };

  const onKeyUp = (e: KeyboardEvent): void => {
    keysDown.delete(e.code);
  };

  canvas.addEventListener("pointerdown", (e) => {
    if (guideOpen || dialogue.isOpen()) {
      return;
    }
    if (e.pointerType === "mouse" && e.button === 0) {
      const rect = canvas.getBoundingClientRect();
      const clickX = e.clientX - rect.left - rect.width / 2 + cameraX;
      const clickY = e.clientY - rect.top - rect.height / 2 + cameraY;
      const dx = clickX / TILE_PX - sim.playerX;
      const dy = clickY / TILE_PX - sim.playerY;
      const len = Math.hypot(dx, dy);
      if (len > 0.1) {
        sim.facingX = dx / len;
        sim.facingY = dy / len;
      }
      triggerBasicStrike();
    }
  });

  const updateJoystick = (clientX: number, clientY: number): void => {
    const maxRadius = Math.max(36, joystickEl.offsetWidth * 0.34);
    const dx = clientX - joyAnchorX;
    const dy = clientY - joyAnchorY;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxRadius);
    const angle = Math.atan2(dy, dx);
    const px = Math.cos(angle) * clamped;
    const py = Math.sin(angle) * clamped;
    puckEl.style.transform = `translate(${px}px, ${py}px)`;
    joyVecX = dist > 6 ? px / maxRadius : 0;
    joyVecY = dist > 6 ? py / maxRadius : 0;
  };

  const resetJoystick = (): void => {
    activePointerId = null;
    joyVecX = 0;
    joyVecY = 0;
    puckEl.style.transform = "translate(0px, 0px)";
    joystickEl.style.transform = "translate(0px, 0px)";
    joystickEl.classList.add("opacity-80");
    joystickEl.classList.remove("opacity-100");
  };

  joystickZoneEl.addEventListener("pointerdown", (e) => {
    if (guideOpen || dialogue.isOpen()) {
      return;
    }
    activePointerId = e.pointerId;
    joystickZoneEl.setPointerCapture(e.pointerId);
    const baseRect = joystickEl.getBoundingClientRect();
    const defaultCx = baseRect.left + baseRect.width / 2;
    const defaultCy = baseRect.top + baseRect.height / 2;
    const shiftX = Math.max(-28, Math.min(28, e.clientX - defaultCx));
    const shiftY = Math.max(-28, Math.min(28, e.clientY - defaultCy));
    joystickEl.style.transform = `translate(${shiftX}px, ${shiftY}px)`;
    joystickEl.classList.remove("opacity-80");
    joystickEl.classList.add("opacity-100");
    joyAnchorX = defaultCx + shiftX;
    joyAnchorY = defaultCy + shiftY;
    updateJoystick(e.clientX, e.clientY);
  });
  joystickZoneEl.addEventListener("pointermove", (e) => {
    if (activePointerId === e.pointerId) {
      updateJoystick(e.clientX, e.clientY);
    }
  });
  joystickZoneEl.addEventListener("pointerup", (e) => {
    if (activePointerId === e.pointerId) {
      resetJoystick();
    }
  });
  joystickZoneEl.addEventListener("pointercancel", resetJoystick);

  viewport.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "touch") {
      return;
    }
    const rect = viewport.getBoundingClientRect();
    if (e.clientX >= rect.right - 36) {
      swipePointerId = e.pointerId;
      swipeStartX = e.clientX;
      swipeStartY = e.clientY;
    }
  });
  viewport.addEventListener("pointerup", (e) => {
    if (swipePointerId === e.pointerId) {
      const dx = e.clientX - swipeStartX;
      const dy = Math.abs(e.clientY - swipeStartY);
      swipePointerId = null;
      if (dx < -48 && dy < 60 && !drawerOpen) {
        drawerOpen = true;
        updateDrawerVisibility();
      }
    }
  });

  let drawerSwipeX = 0;
  drawerEl.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch") {
      drawerSwipeX = e.clientX;
    }
  });
  drawerEl.addEventListener("pointerup", (e) => {
    if (e.pointerType === "touch" && drawerOpen && window.innerWidth < 1024) {
      if (e.clientX - drawerSwipeX > 56) {
        drawerOpen = false;
        updateDrawerVisibility();
      }
    }
  });

  strikeBtn.addEventListener("click", triggerBasicStrike);
  skill1Btn.addEventListener("click", triggerPrimarySkill);
  skill2Btn.addEventListener("click", triggerTacticalSkill);
  dashBtn.addEventListener("click", () => {
    if (sim.triggerDashGuard()) {
      props.sfx.play("dash");
      handleTutorialProgress(tutorialQuest.recordEvent("dash"));
      syncLogDom();
    }
  });
  interactBtn.addEventListener("click", triggerInteract);
  fateBtn.addEventListener("click", triggerFate);

  const sfxBtn = container.querySelector<HTMLButtonElement>("#toggle-sfx-btn");
  sfxBtn?.addEventListener("click", () => {
    const muted = props.sfx.toggleMute();
    sfxBtn.textContent = muted ? "Sound Off" : "Sound On";
    sfxBtn.setAttribute("aria-pressed", String(!muted));
  });

  container.querySelector("#world-guide-btn")?.addEventListener("click", openGuide);

  container.querySelector("#toggle-drawer-btn")?.addEventListener("click", () => {
    drawerOpen = !drawerOpen;
    updateDrawerVisibility();
  });
  container.querySelector("#close-drawer-btn")?.addEventListener("click", () => {
    drawerOpen = false;
    updateDrawerVisibility();
  });

  const cleanup = (): void => {
    cancelAnimationFrame(rafId);
    if (biomeBannerTimerId !== null) {
      window.clearTimeout(biomeBannerTimerId);
      biomeBannerTimerId = null;
    }
    closeGuideOverlay?.();
    dialogue.destroy();
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    window.removeEventListener("resize", resizeCanvas);
  };

  container.querySelector("#world-exit-btn")?.addEventListener("click", () => {
    persistAutoSave();
    cleanup();
    props.onExitToHub(account);
  });

  concludeBtn.addEventListener("click", () => {
    if (sim.concludeVictoryRun() && sim.runEnded) {
      persistAutoSave();
      cleanup();
      props.onRunFinished(account, sim.snapshotSlot(), sim.runEnded.outcome, sim.runEnded.reason);
    }
  });

  const drawMinimap = (viewW: number): void => {
    const mapSize = 112;
    const pad = 12;
    const ox = viewW - mapSize - pad;
    const oy = pad;
    const spanTiles = 28;
    const cell = mapSize / spanTiles;
    const ptx = Math.floor(sim.playerX);
    const pty = Math.floor(sim.playerY);
    const half = Math.floor(spanTiles / 2);

    ctx.save();
    ctx.fillStyle = "rgba(9, 9, 11, 0.84)";
    ctx.strokeStyle = "#3f3f46";
    ctx.lineWidth = 1.5;
    ctx.fillRect(ox, oy, mapSize, mapSize);
    ctx.strokeRect(ox, oy, mapSize, mapSize);

    for (let dy = -half; dy < half; dy += 1) {
      for (let dx = -half; dx < half; dx += 1) {
        const tx = ptx + dx;
        const ty = pty + dy;
        const key = tileKey(tx, ty);
        if (!sim.exploredTiles.has(key)) {
          continue;
        }
        const { cx, cy, lx, ly } = worldToChunk(tx, ty);
        const chunk = sim.getChunk(cx, cy);
        const tile = chunk.tiles[ly * CHUNK_SIZE + lx];
        const pal = BIOME_PALETTES[chunk.biomeId] ?? BIOME_PALETTES.biome_ashen_citadel;
        ctx.fillStyle = tile === "wall" ? "#18181b" : pal.mini;
        ctx.globalAlpha = sim.visibleTiles.has(key) ? 0.9 : 0.4;
        ctx.fillRect(ox + (dx + half) * cell, oy + (dy + half) * cell, cell + 0.5, cell + 0.5);
      }
    }

    ctx.globalAlpha = 1;
    for (const enemy of sim.enemies) {
      const dx = Math.floor(enemy.x) - ptx;
      const dy = Math.floor(enemy.y) - pty;
      if (Math.abs(dx) < half && Math.abs(dy) < half && sim.visibleTiles.has(tileKey(Math.floor(enemy.x), Math.floor(enemy.y)))) {
        ctx.fillStyle = "#f43f5e";
        ctx.fillRect(ox + (dx + half) * cell, oy + (dy + half) * cell, 3, 3);
      }
    }

    ctx.fillStyle = "#fde047";
    ctx.beginPath();
    ctx.arc(ox + mapSize / 2, oy + mapSize / 2, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const renderFrame = (nowMs: number): void => {
    const dtSec = (nowMs - lastFrameMs) / 1000;
    lastFrameMs = nowMs;

    let inputX = joyVecX;
    let inputY = joyVecY;
    if (keysDown.has("KeyW") || keysDown.has("ArrowUp")) inputY -= 1;
    if (keysDown.has("KeyS") || keysDown.has("ArrowDown")) inputY += 1;
    if (keysDown.has("KeyA") || keysDown.has("ArrowLeft")) inputX -= 1;
    if (keysDown.has("KeyD") || keysDown.has("ArrowRight")) inputX += 1;

    const prevLogLen = sim.eventLog.length;
    const isPaused = guideOpen || dialogue.isOpen();
    const biomeChanged = isPaused ? false : sim.step(inputX, inputY, dtSec);
    if (!isPaused && tutorialQuest.isActive()) {
      handleTutorialProgress(tutorialQuest.recordPosition(sim.playerX, sim.playerY));
    }
    if (sim.slot.stats.hp < prevHp) {
      const lost = prevHp - sim.slot.stats.hp;
      props.sfx.play("hurt");
      pulseHaptic(22);
      fx.triggerShake(5, 0.2, reducedMotion);
      fx.addFloatingText(sim.playerX, sim.playerY - 0.6, `-${lost}`, "#fb7185", 1.1);
    }
    prevHp = sim.slot.stats.hp;

    if (sim.slot.level > prevLevel) {
      prevLevel = sim.slot.level;
      props.sfx.play("levelUp");
      fx.addFloatingText(sim.playerX, sim.playerY - 0.9, `LEVEL ${sim.slot.level}!`, "#fde047", 1.3);
    }

    const currentBossId = sim.activeBoss?.spec.bossId ?? null;
    if (prevBossId && !currentBossId) {
      props.sfx.play("victory");
      fx.triggerShake(8, 0.35, reducedMotion);
      fx.addFloatingText(sim.playerX, sim.playerY - 0.9, "CALAMITY SLAIN!", "#fde047", 1.35);
    }
    prevBossId = currentBossId;

    fx.step(dtSec, sim.playerX, sim.playerY, sim.currentBiome, reducedMotion);

    if (sim.runEnded) {
      props.sfx.play(sim.runEnded.outcome === "victory" ? "victory" : "hurt");
      persistAutoSave();
      cleanup();
      props.onRunFinished(account, sim.snapshotSlot(), sim.runEnded.outcome, sim.runEnded.reason);
      return;
    }
    if (biomeChanged) {
      persistAutoSave();
      syncLogDom();
      showBiomeEntryBanner(sim.currentBiome);
    } else if (sim.eventLog.length !== prevLogLen) {
      syncLogDom();
    }

    if (sim.dirty && nowMs - lastAutoSaveMs >= 4000) {
      lastAutoSaveMs = nowMs;
      persistAutoSave();
    }

    const targetCamX = sim.playerX * TILE_PX;
    const targetCamY = sim.playerY * TILE_PX;
    const follow = Math.min(1, dtSec * 8);
    cameraX += (targetCamX - cameraX) * follow;
    cameraY += (targetCamY - cameraY) * follow;

    const rect = viewport.getBoundingClientRect();
    const viewW = rect.width;
    const viewH = rect.height;

    ctx.fillStyle = "#09090b";
    ctx.fillRect(0, 0, viewW, viewH);

    const shake = fx.getShakeOffset(reducedMotion);
    const originScreenX = viewW / 2 - cameraX + shake.x;
    const originScreenY = viewH / 2 - cameraY + shake.y;

    const minTx = Math.floor((cameraX - viewW / 2) / TILE_PX) - 1;
    const maxTx = Math.ceil((cameraX + viewW / 2) / TILE_PX) + 1;
    const minTy = Math.floor((cameraY - viewH / 2) / TILE_PX) - 1;
    const maxTy = Math.ceil((cameraY + viewH / 2) / TILE_PX) + 1;

    const renderedChunks = new Set<string>();

    for (let ty = minTy; ty <= maxTy; ty += 1) {
      for (let tx = minTx; tx <= maxTx; tx += 1) {
        const key = tileKey(tx, ty);
        const isVisible = sim.visibleTiles.has(key);
        const isExplored = isVisible || sim.exploredTiles.has(key);
        const sx = Math.floor(originScreenX + tx * TILE_PX);
        const sy = Math.floor(originScreenY + ty * TILE_PX);

        if (!isExplored) {
          ctx.fillStyle = "#09090b";
          ctx.fillRect(sx, sy, TILE_PX + 1, TILE_PX + 1);
          continue;
        }

        const { cx, cy, lx, ly } = worldToChunk(tx, ty);
        const chunk = sim.getChunk(cx, cy);
        renderedChunks.add(`${cx},${cy}`);
        const tile = chunk.tiles[ly * CHUNK_SIZE + lx];
        const palette = BIOME_PALETTES[chunk.biomeId] ?? BIOME_PALETTES.biome_ashen_citadel;

        if (tile === "wall") {
          ctx.fillStyle = palette.wall;
          ctx.fillRect(sx, sy, TILE_PX, TILE_PX);
          ctx.fillStyle = palette.wallTop;
          ctx.fillRect(sx + 2, sy + 2, TILE_PX - 4, TILE_PX - 10);
        } else if (tile === "path") {
          ctx.fillStyle = palette.path;
          ctx.fillRect(sx, sy, TILE_PX, TILE_PX);
        } else {
          ctx.fillStyle = (tx + ty) % 2 === 0 ? palette.floorA : palette.floorB;
          ctx.fillRect(sx, sy, TILE_PX, TILE_PX);
        }

        if (!isVisible) {
          ctx.fillStyle = "rgba(9, 9, 11, 0.62)";
          ctx.fillRect(sx, sy, TILE_PX + 1, TILE_PX + 1);
        }
      }
    }

    for (const cKey of renderedChunks) {
      const [cxStr, cyStr] = cKey.split(",");
      const chunk = sim.getChunk(Number(cxStr), Number(cyStr));

      for (const hazard of chunk.hazards) {
        if (sim.suppressedHazards.has(hazard.id)) {
          continue;
        }
        const tx = chunk.cx * CHUNK_SIZE + hazard.localX;
        const ty = chunk.cy * CHUNK_SIZE + hazard.localY;
        const key = tileKey(tx, ty);
        if (!sim.exploredTiles.has(key)) {
          continue;
        }
        const sx = originScreenX + (tx + 0.5) * TILE_PX;
        const sy = originScreenY + (ty + 0.5) * TILE_PX;
        drawManifestToken(
          ctx,
          getAsset(hazard.assetId),
          spriteCache,
          sx,
          sy,
          24,
          !sim.visibleTiles.has(key)
        );
      }

      for (const poi of chunk.pois) {
        const tx = chunk.cx * CHUNK_SIZE + poi.localX;
        const ty = chunk.cy * CHUNK_SIZE + poi.localY;
        const key = tileKey(tx, ty);
        if (!sim.exploredTiles.has(key)) {
          continue;
        }
        const sx = originScreenX + (tx + 0.5) * TILE_PX;
        const sy = originScreenY + (ty + 0.5) * TILE_PX;
        const isSpent = sim.visitedPois.has(poi.id);
        drawManifestToken(
          ctx,
          getAsset(poi.assetId),
          spriteCache,
          sx,
          sy,
          poi.assetId === "poi_boss_gate" ? 36 : 28,
          isSpent || !sim.visibleTiles.has(key)
        );
      }
    }

    for (const comp of sim.wanderingCompanions) {
      if (comp.negotiated) {
        continue;
      }
      const key = tileKey(Math.floor(comp.x), Math.floor(comp.y));
      if (!sim.visibleTiles.has(key)) {
        continue;
      }
      const sx = originScreenX + comp.x * TILE_PX;
      const sy = originScreenY + comp.y * TILE_PX;
      ctx.save();
      ctx.strokeStyle = "rgba(250, 204, 21, 0.7)";
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(sx, sy, 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      drawManifestToken(ctx, getAsset(comp.companionId), spriteCache, sx, sy, 26, false);
    }

    for (const comp of sim.activeCompanions) {
      const sx = originScreenX + comp.x * TILE_PX;
      const sy = originScreenY + comp.y * TILE_PX;
      ctx.save();
      ctx.strokeStyle = "rgba(52, 211, 153, 0.75)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, 16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      drawManifestToken(ctx, getAsset(comp.record.companionId), spriteCache, sx, sy, 24, false);
    }

    for (const enemy of sim.enemies) {
      const key = tileKey(Math.floor(enemy.x), Math.floor(enemy.y));
      if (!sim.visibleTiles.has(key)) {
        continue;
      }
      const sx = originScreenX + enemy.x * TILE_PX;
      const sy = originScreenY + enemy.y * TILE_PX;

      if (!enemy.aggroed) {
        ctx.save();
        ctx.strokeStyle = "rgba(244, 63, 94, 0.16)";
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(sx, sy, enemy.aggroRange * TILE_PX, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (enemy.windupTimer > 0) {
        const progress = 1 - enemy.windupTimer / 0.85;
        ctx.save();
        ctx.fillStyle = "rgba(244, 63, 94, 0.22)";
        ctx.strokeStyle = "rgba(244, 63, 94, 0.9)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx, sy, 18 + progress * 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      const tokenSize = enemy.isElite ? 34 : 26;
      drawManifestToken(ctx, getAsset(enemy.assetId), spriteCache, sx, sy, tokenSize, false);

      if (enemy.hitFlashTimer > 0) {
        ctx.save();
        ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
        ctx.beginPath();
        ctx.arc(sx, sy, tokenSize / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      const barW = 28;
      ctx.fillStyle = "#18181b";
      ctx.fillRect(sx - barW / 2, sy - tokenSize / 2 - 8, barW, 4);
      ctx.fillStyle = enemy.exposedTimer > 0 ? "#fb923c" : "#f43f5e";
      ctx.fillRect(sx - barW / 2, sy - tokenSize / 2 - 8, barW * (enemy.hp / enemy.maxHp), 4);

      if (enemy.exposedTimer > 0) {
        ctx.fillStyle = "#fde047";
        ctx.font = "700 8px ui-monospace, monospace";
        ctx.textAlign = "center";
        ctx.fillText("EXPOSED", sx, sy - tokenSize / 2 - 12);
      }
    }

    if (sim.activeBoss) {
      const boss = sim.activeBoss;
      const arenaSx = originScreenX + boss.arenaX * TILE_PX;
      const arenaSy = originScreenY + boss.arenaY * TILE_PX;
      ctx.save();
      ctx.strokeStyle = "rgba(225, 29, 72, 0.55)";
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(arenaSx, arenaSy, boss.arenaRadius * TILE_PX, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      for (const zone of boss.zones) {
        const zx = originScreenX + zone.x * TILE_PX;
        const zy = originScreenY + zone.y * TILE_PX;
        const zr = zone.radius * TILE_PX;
        ctx.save();
        const zoneColor =
          zone.kind === "void_aoe"
            ? "168, 85, 247"
            : zone.kind === "molten_eruption" || zone.kind === "shockwave"
              ? "249, 115, 22"
              : "132, 204, 22";
        ctx.fillStyle = `rgba(${zoneColor}, ${zone.telegraphTimer > 0 ? 0.18 : 0.42})`;
        ctx.strokeStyle = `rgba(${zoneColor}, 0.9)`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(zx, zy, zr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      const bsx = originScreenX + boss.x * TILE_PX;
      const bsy = originScreenY + boss.y * TILE_PX;
      if (boss.windupTimer > 0) {
        ctx.save();
        ctx.strokeStyle = "rgba(251, 113, 133, 0.95)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(bsx, bsy, 34, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      drawManifestToken(ctx, getAsset(boss.spec.bossId), spriteCache, bsx, bsy, 46, false);
      if (boss.exposedTimer > 0) {
        ctx.fillStyle = "#fde047";
        ctx.font = "700 9px ui-monospace, monospace";
        ctx.textAlign = "center";
        ctx.fillText("EXPOSED · TRUE CRIT", bsx, bsy - 30);
      }

      bossHudBar.classList.remove("hidden");
      bossHudName.textContent = `${boss.spec.name} (${boss.spec.raceLabel})`;
      bossHudPhase.textContent = `Phase ${boss.phase}`;
      const bossPct = `${Math.round((boss.hp / boss.maxHp) * 100)}%`;
      bossHudFill.style.width = bossPct;
      bossHudGhost.style.width = bossPct;
      bossHudHp.textContent = `${boss.hp} / ${boss.maxHp} HP · ${boss.armor} AR`;
    } else {
      bossHudBar.classList.add("hidden");
    }

    for (const fx of sim.strikeFeedbacks) {
      const sx = originScreenX + fx.x * TILE_PX;
      const sy = originScreenY + fx.y * TILE_PX;
      ctx.save();
      ctx.strokeStyle = fx.isCrit ? "rgba(250, 204, 21, 0.95)" : "rgba(226, 232, 240, 0.75)";
      ctx.lineWidth = fx.isCrit ? 4 : 2;
      ctx.beginPath();
      ctx.arc(sx, sy, fx.radius * TILE_PX * 0.75, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const playerSx = originScreenX + sim.playerX * TILE_PX;
    const playerSy = originScreenY + sim.playerY * TILE_PX;

    const beacon = tutorialQuest.getBeaconTarget(sim);
    if (beacon) {
      const bx = originScreenX + beacon.x * TILE_PX;
      const by = originScreenY + beacon.y * TILE_PX;
      const pulse = reducedMotion ? 0 : Math.sin(nowMs / 260) * 4;
      ctx.save();
      ctx.strokeStyle = "rgba(217, 164, 65, 0.9)";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(bx, by, 21 + pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = "center";
      ctx.fillStyle = "#f0cf88";
      ctx.fillText(beacon.label, bx, by - 28 - pulse * 0.4);
      ctx.restore();
    }

    if (sim.isGuarding() || sim.invulnerableTimer > 0) {
      ctx.save();
      ctx.strokeStyle =
        sim.invulnerableTimer > 0 ? "rgba(250, 204, 21, 0.9)" : "rgba(56, 189, 248, 0.85)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(playerSx, playerSy, 19, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    drawManifestToken(ctx, getAsset(props.slot.raceId), spriteCache, playerSx, playerSy, 28, false);

    ctx.fillStyle = "#fde047";
    ctx.beginPath();
    ctx.arc(playerSx + sim.facingX * 15, playerSy + sim.facingY * 15, 2.5, 0, Math.PI * 2);
    ctx.fill();

    for (const p of fx.particles) {
      const px = originScreenX + p.x * TILE_PX;
      const py = originScreenY + p.y * TILE_PX;
      ctx.save();
      ctx.globalAlpha = Math.max(0, (p.life / p.maxLife) * p.alpha);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(px, py, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const ft of fx.floatingTexts) {
      const fxX = originScreenX + ft.x * TILE_PX;
      const fxY = originScreenY + ft.y * TILE_PX;
      ctx.save();
      ctx.globalAlpha = Math.min(1, ft.life / (ft.maxLife * 0.45));
      ctx.font = `700 ${Math.round(12 * ft.scale)}px "JetBrains Mono", ui-monospace, monospace`;
      ctx.textAlign = "center";
      ctx.strokeStyle = "#09090b";
      ctx.lineWidth = 3;
      ctx.strokeText(ft.text, fxX, fxY);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, fxX, fxY);
      ctx.restore();
    }

    drawMinimap(viewW);

    const biomeLabel = getBiomeName(sim.currentBiome);
    if (hudCache.biome !== biomeLabel) {
      hudCache.biome = biomeLabel;
      biomeEl.textContent = biomeLabel;
    }
    const coordsLabel = `(${Math.floor(sim.playerX)}, ${Math.floor(sim.playerY)})`;
    if (hudCache.coords !== coordsLabel) {
      hudCache.coords = coordsLabel;
      coordsEl.textContent = coordsLabel;
    }
    const compass = sim.nearestBossGateSummary();
    const compassLabel =
      compass.distance > 0 ? `Sanctum ${compass.dir} ${compass.distance}m` : compass.label;
    if (hudCache.compass !== compassLabel) {
      hudCache.compass = compassLabel;
      compassEl.textContent = compassLabel;
    }
    concludeBtn.classList.toggle("hidden", sim.slot.bossesDefeated.length === 0 || sim.activeBoss !== null);
    concludeBtn.classList.toggle("inline-flex", sim.slot.bossesDefeated.length > 0 && sim.activeBoss === null);

    const hpLabel = `${sim.slot.stats.hp}/${sim.slot.stats.maxHp}`;
    if (hudCache.hp !== hpLabel) {
      hudCache.hp = hpLabel;
      hpTextEl.textContent = hpLabel;
      const hpPct = `${Math.round((sim.slot.stats.hp / sim.slot.stats.maxHp) * 100)}%`;
      hpBarEl.style.width = hpPct;
      hpGhostEl.style.width = hpPct;
      const isLowHp = !reducedMotion && sim.slot.stats.hp > 0 && sim.slot.stats.hp / sim.slot.stats.maxHp <= 0.25;
      lowHpVignetteEl.classList.toggle("hidden", !isLowHp);
    }
    const stLabel = `${sim.slot.stats.stamina}/${sim.slot.stats.maxStamina}`;
    if (hudCache.st !== stLabel) {
      hudCache.st = stLabel;
      stTextEl.textContent = stLabel;
      stBarEl.style.width = `${Math.round((sim.slot.stats.stamina / sim.slot.stats.maxStamina) * 100)}%`;
    }

    strikeBtn.disabled = sim.strikeCooldown > 0 || sim.staminaFloat < BASIC_STRIKE_STAMINA;
    skill1Btn.disabled = sim.primaryCooldown > 0 || sim.staminaFloat < PRIMARY_SKILL_STAMINA;
    skill1Btn.textContent =
      sim.primaryCooldown > 0
        ? `1: ${sim.primaryCooldown.toFixed(1)}s`
        : `1: ${primarySkillName}`;
    skill2Btn.disabled = sim.tacticalCooldown > 0 || sim.staminaFloat < TACTICAL_SKILL_STAMINA;
    skill2Btn.textContent =
      sim.tacticalCooldown > 0
        ? `2: ${sim.tacticalCooldown.toFixed(1)}s`
        : `2: ${tacticalSkillName}`;
    dashBtn.disabled = sim.dashCooldown > 0 || sim.staminaFloat < DASH_STAMINA_COST;
    dashBtn.textContent = sim.dashCooldown > 0 ? `Dash ${sim.dashCooldown.toFixed(1)}s` : "Dash";

    const interactionTarget = detectInteractionTarget(sim);
    const promptInfo = formatInteractionPrompt(interactionTarget);
    const promptLabel = dialogue.isOpen() ? "" : promptInfo.banner;
    interactBtn.disabled = dialogue.isOpen() || sim.runEnded !== null;
    if (hudCache.interactLabel !== promptInfo.buttonLabel) {
      hudCache.interactLabel = promptInfo.buttonLabel;
      interactBtn.textContent = promptInfo.buttonLabel;
    }
    if (hudCache.prompt !== promptLabel) {
      hudCache.prompt = promptLabel;
      if (promptLabel) {
        poiPromptEl.textContent = promptLabel;
        poiPromptEl.classList.remove("hidden");
      } else {
        poiPromptEl.classList.add("hidden");
      }
    }

    if (sim.lastDiceRoll) {
      const ageMs = Date.now() - sim.lastDiceRoll.triggeredAtMs;
      if (ageMs < 5500) {
        if (lastRenderedDiceMs !== sim.lastDiceRoll.triggeredAtMs) {
          lastRenderedDiceMs = sim.lastDiceRoll.triggeredAtMs;
          diceBannerEl.classList.remove("eunioa-dice-banner-enter");
          diceBannerEl.innerHTML = renderDiceBannerHtml(sim.lastDiceRoll.outcome);
          void diceBannerEl.offsetWidth;
          diceBannerEl.classList.add("eunioa-dice-banner-enter");
        }
        diceBannerEl.classList.remove("hidden");
      } else {
        diceBannerEl.classList.add("hidden");
      }
    }

    rafId = requestAnimationFrame(renderFrame);
  };

  resizeCanvas();
  syncLogDom();
  syncTutorialDom();
  showBiomeEntryBanner(sim.currentBiome);
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("resize", resizeCanvas);
  rafId = requestAnimationFrame(renderFrame);

  return cleanup;
}
