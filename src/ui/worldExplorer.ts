import { getAsset, probeSpriteSheet, type AssetEntry } from "../assets/manifest.ts";
import type { AccountRecord, CampaignSlotRecord } from "../auth/types.ts";
import type { CampaignManager } from "../campaign/manager.ts";
import { getBiomeName, getClassName, SKILL_POOL, STARTER_CLASSES } from "../campaign/roster.ts";
import type { WorldGenerator } from "../wasm/bridge.ts";
import {
  CHUNK_SIZE,
  DASH_COOLDOWN_SEC,
  DASH_STAMINA_COST,
  TILE_PX,
  tileKey,
  WorldSimulation,
  worldToChunk
} from "../world/engine.ts";

export interface WorldExplorerProps {
  account: AccountRecord;
  slot: CampaignSlotRecord;
  manager: CampaignManager;
  worldGenerator: WorldGenerator;
  onAccountChanged: (nextAccount: AccountRecord) => void;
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

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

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

export function mountWorldExplorer(container: HTMLElement, props: WorldExplorerProps): () => void {
  let account = props.account;
  const sim = new WorldSimulation(props.slot, props.worldGenerator);
  const spriteCache = new Map<string, HTMLImageElement | null>();

  const preloadIds = [
    props.slot.raceId,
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

  const starterClass = STARTER_CLASSES.find((c) => c.id === props.slot.classId);
  const primarySkillId =
    props.slot.customClass?.primarySkill ?? starterClass?.primarySkill ?? "stagger_cleave";
  const tacticalSkillId =
    props.slot.customClass?.tacticalSkill ?? starterClass?.tacticalSkill ?? "shield_guard";
  const primarySkillName =
    SKILL_POOL.find((s) => s.id === primarySkillId)?.name ?? "Primary Skill";
  const tacticalSkillName =
    SKILL_POOL.find((s) => s.id === tacticalSkillId)?.name ?? "Tactical Skill";

  let drawerOpen = window.innerWidth >= 1024;
  let lastSavedLabel = "Synced";
  let lastAutoSaveMs = performance.now();
  let cameraX = sim.playerX * TILE_PX;
  let cameraY = sim.playerY * TILE_PX;
  let rafId = 0;
  let lastFrameMs = performance.now();

  const keysDown = new Set<string>();
  let joyVecX = 0;
  let joyVecY = 0;
  let activePointerId: number | null = null;

  container.innerHTML = `
    <div class="flex h-screen flex-col overflow-hidden bg-zinc-950 text-zinc-100 select-none">
      <header class="z-20 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-950/95 px-3 py-2.5 sm:px-4">
        <div class="flex min-w-0 items-center gap-2.5">
          <button
            id="world-exit-btn"
            type="button"
            class="shrink-0 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs font-semibold text-zinc-200 transition hover:border-amber-500/60"
          >
            &larr; Hub
          </button>
          <div class="min-w-0">
            <div class="flex items-center gap-2">
              <span class="truncate text-sm font-bold text-zinc-100">${escapeHtml(props.slot.campaignName)}</span>
              <span id="hud-biome" class="rounded bg-zinc-800 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                ${escapeHtml(getBiomeName(sim.currentBiome))}
              </span>
            </div>
            <div class="flex flex-wrap items-center gap-x-2.5 text-[11px] text-zinc-400">
              <span>${escapeHtml(getClassName(props.slot.classId, props.slot.customClass))} Lv ${props.slot.level}</span>
              <span id="hud-coords" class="font-mono">(${Math.floor(sim.playerX)}, ${Math.floor(sim.playerY)})</span>
              <span class="hidden font-mono text-zinc-500 sm:inline">Seed #${props.slot.seed}</span>
            </div>
          </div>
        </div>

        <div class="flex items-center gap-2.5">
          <div class="flex items-center gap-2 text-[11px]">
            <div class="w-24 sm:w-28">
              <div class="flex justify-between font-mono text-[10px] text-rose-300">
                <span>HP</span>
                <span id="hud-hp-text">${sim.slot.stats.hp}/${sim.slot.stats.maxHp}</span>
              </div>
              <div class="mt-0.5 h-1.5 overflow-hidden rounded-full bg-zinc-800">
                <div id="hud-hp-bar" class="h-full bg-rose-500 transition-all" style="width: 100%"></div>
              </div>
            </div>
            <div class="w-24 sm:w-28">
              <div class="flex justify-between font-mono text-[10px] text-amber-300">
                <span>ST</span>
                <span id="hud-st-text">${sim.slot.stats.stamina}/${sim.slot.stats.maxStamina}</span>
              </div>
              <div class="mt-0.5 h-1.5 overflow-hidden rounded-full bg-zinc-800">
                <div id="hud-st-bar" class="h-full bg-amber-400 transition-all" style="width: 100%"></div>
              </div>
            </div>
          </div>

          <span id="hud-save-status" class="hidden rounded-full border border-emerald-500/30 bg-emerald-950/40 px-2.5 py-0.5 text-[10px] font-medium text-emerald-300 md:inline">
            ${lastSavedLabel}
          </span>

          <button
            id="toggle-drawer-btn"
            type="button"
            class="rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs font-semibold text-zinc-200 transition hover:border-amber-500/50"
          >
            Log
          </button>
        </div>
      </header>

      <div class="relative flex min-h-0 flex-1 overflow-hidden">
        <div id="world-viewport" class="relative flex-1 overflow-hidden bg-zinc-950">
          <canvas id="world-canvas" class="block h-full w-full"></canvas>

          <div
            id="poi-prompt"
            class="pointer-events-none absolute top-3 left-1/2 hidden -translate-x-1/2 rounded-full border border-amber-400/50 bg-zinc-950/90 px-3.5 py-1 text-xs font-semibold text-amber-200 shadow-lg"
          ></div>

          <div class="pointer-events-none absolute bottom-3 left-1/2 hidden -translate-x-1/2 rounded-lg border border-zinc-800/90 bg-zinc-950/80 px-3 py-1 text-[11px] text-zinc-400 lg:block">
            <span class="font-mono text-zinc-200">WASD</span> Move &middot;
            <span class="font-mono text-zinc-200">Space</span> Dash/Guard &middot;
            <span class="font-mono text-zinc-200">E</span> Interact &middot;
            <span class="font-mono text-zinc-200">1/2</span> Skills
          </div>

          <div class="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex items-end justify-between px-4 lg:bottom-4">
            <div
              id="virtual-joystick"
              class="pointer-events-auto relative flex h-28 w-28 touch-none items-center justify-center rounded-full border border-zinc-700/80 bg-zinc-900/65 shadow-xl backdrop-blur sm:h-32 sm:w-32 lg:hidden"
              aria-label="Virtual movement joystick"
            >
              <span class="pointer-events-none absolute top-2 text-[10px] font-bold text-zinc-500">N</span>
              <span class="pointer-events-none absolute bottom-2 text-[10px] font-bold text-zinc-500">S</span>
              <span class="pointer-events-none absolute left-2.5 text-[10px] font-bold text-zinc-500">W</span>
              <span class="pointer-events-none absolute right-2.5 text-[10px] font-bold text-zinc-500">E</span>
              <div
                id="joystick-puck"
                class="pointer-events-none h-11 w-11 rounded-full border-2 border-amber-400/80 bg-amber-500/25 shadow-md"
              ></div>
            </div>

            <div class="pointer-events-auto ml-auto flex flex-wrap items-center justify-end gap-2">
              <button
                id="btn-interact"
                type="button"
                class="rounded-xl border border-amber-500/50 bg-zinc-900/85 px-3 py-2.5 text-xs font-bold text-amber-200 shadow-lg backdrop-blur transition active:scale-95 disabled:opacity-40"
              >
                Interact [E]
              </button>
              <button
                id="btn-dash"
                type="button"
                class="rounded-xl border border-sky-500/50 bg-zinc-900/85 px-3 py-2.5 text-xs font-bold text-sky-200 shadow-lg backdrop-blur transition active:scale-95 disabled:opacity-40"
              >
                Dash [Space]
              </button>
              <button
                id="btn-skill-1"
                type="button"
                class="hidden rounded-xl border border-zinc-700 bg-zinc-900/85 px-3 py-2.5 text-xs font-semibold text-zinc-200 shadow-lg backdrop-blur transition hover:border-amber-500/50 sm:inline-flex"
              >
                1: ${escapeHtml(primarySkillName)}
              </button>
              <button
                id="btn-skill-2"
                type="button"
                class="hidden rounded-xl border border-zinc-700 bg-zinc-900/85 px-3 py-2.5 text-xs font-semibold text-zinc-200 shadow-lg backdrop-blur transition hover:border-amber-500/50 sm:inline-flex"
              >
                2: ${escapeHtml(tacticalSkillName)}
              </button>
            </div>
          </div>
        </div>

        <aside
          id="event-drawer"
          class="${
            drawerOpen ? "flex" : "hidden"
          } absolute inset-y-0 right-0 z-20 w-72 flex-col border-l border-zinc-800 bg-zinc-950/95 backdrop-blur lg:static lg:w-80"
        >
          <div class="flex items-center justify-between border-b border-zinc-800 px-3.5 py-2.5">
            <span class="text-xs font-bold uppercase tracking-wider text-amber-300">Exploration &amp; Combat Log</span>
            <button
              id="close-drawer-btn"
              type="button"
              class="rounded px-2 py-0.5 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
            >
              Close
            </button>
          </div>
          <div class="border-b border-zinc-800/80 px-3.5 py-2.5 text-[11px] text-zinc-400">
            <div class="flex justify-between">
              <span>EXP</span>
              <span id="drawer-exp" class="font-mono text-zinc-200">${sim.slot.exp}</span>
            </div>
            <div class="mt-1 flex justify-between">
              <span>Explored Tiles</span>
              <span id="drawer-explored" class="font-mono text-zinc-200">${sim.exploredTiles.size}</span>
            </div>
            <div class="mt-1 flex justify-between">
              <span>Companions</span>
              <span class="font-mono text-zinc-200">${sim.slot.companions.length}</span>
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
  const coordsEl = container.querySelector<HTMLElement>("#hud-coords")!;
  const hpTextEl = container.querySelector<HTMLElement>("#hud-hp-text")!;
  const hpBarEl = container.querySelector<HTMLElement>("#hud-hp-bar")!;
  const stTextEl = container.querySelector<HTMLElement>("#hud-st-text")!;
  const stBarEl = container.querySelector<HTMLElement>("#hud-st-bar")!;
  const saveStatusEl = container.querySelector<HTMLElement>("#hud-save-status")!;
  const poiPromptEl = container.querySelector<HTMLElement>("#poi-prompt")!;
  const dashBtn = container.querySelector<HTMLButtonElement>("#btn-dash")!;
  const interactBtn = container.querySelector<HTMLButtonElement>("#btn-interact")!;
  const drawerEl = container.querySelector<HTMLElement>("#event-drawer")!;
  const logListEl = container.querySelector<HTMLUListElement>("#event-log-list")!;
  const drawerExpEl = container.querySelector<HTMLElement>("#drawer-exp")!;
  const drawerExploredEl = container.querySelector<HTMLElement>("#drawer-explored")!;
  const joystickEl = container.querySelector<HTMLElement>("#virtual-joystick")!;
  const puckEl = container.querySelector<HTMLElement>("#joystick-puck")!;

  const syncLogDom = (): void => {
    drawerExpEl.textContent = String(sim.slot.exp);
    drawerExploredEl.textContent = String(sim.exploredTiles.size);
    logListEl.innerHTML = sim.eventLog
      .map((entry) => {
        const tone =
          entry.kind === "hazard"
            ? "border-rose-500/40 bg-rose-950/30 text-rose-200"
            : entry.kind === "discovery"
              ? "border-amber-500/40 bg-amber-950/30 text-amber-200"
              : entry.kind === "save"
                ? "border-emerald-500/40 bg-emerald-950/30 text-emerald-200"
                : "border-zinc-800 bg-zinc-900/70 text-zinc-300";
        return `<li class="rounded-lg border px-2.5 py-2 leading-relaxed ${tone}">${escapeHtml(entry.text)}</li>`;
      })
      .join("");
  };

  const persistAutoSave = (reason?: string): void => {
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
      if (reason) {
        sim.pushLog("save", reason);
        syncLogDom();
      }
    }
  };

  const triggerInteract = (): void => {
    const outcome = sim.interactNearestPoi();
    if (outcome.shouldSave) {
      persistAutoSave();
    }
    syncLogDom();
  };

  const triggerSkillPreview = (skillName: string): void => {
    sim.pushLog("info", `${skillName} readied — full real-time combat executes in Section 5.`);
    syncLogDom();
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

  const onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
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
        syncLogDom();
      }
    } else if (code === "KeyE") {
      e.preventDefault();
      triggerInteract();
    } else if (code === "Digit1") {
      triggerSkillPreview(primarySkillName);
    } else if (code === "Digit2") {
      triggerSkillPreview(tacticalSkillName);
    }
  };

  const onKeyUp = (e: KeyboardEvent): void => {
    keysDown.delete(e.code);
  };

  const updateJoystick = (clientX: number, clientY: number): void => {
    const rect = joystickEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxRadius = rect.width * 0.34;
    const dx = clientX - cx;
    const dy = clientY - cy;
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
  };

  joystickEl.addEventListener("pointerdown", (e) => {
    activePointerId = e.pointerId;
    joystickEl.setPointerCapture(e.pointerId);
    updateJoystick(e.clientX, e.clientY);
  });
  joystickEl.addEventListener("pointermove", (e) => {
    if (activePointerId === e.pointerId) {
      updateJoystick(e.clientX, e.clientY);
    }
  });
  joystickEl.addEventListener("pointerup", (e) => {
    if (activePointerId === e.pointerId) {
      resetJoystick();
    }
  });
  joystickEl.addEventListener("pointercancel", resetJoystick);

  container.querySelector("#btn-dash")?.addEventListener("click", () => {
    if (sim.triggerDashGuard()) {
      syncLogDom();
    }
  });
  container.querySelector("#btn-interact")?.addEventListener("click", triggerInteract);
  container
    .querySelector("#btn-skill-1")
    ?.addEventListener("click", () => triggerSkillPreview(primarySkillName));
  container
    .querySelector("#btn-skill-2")
    ?.addEventListener("click", () => triggerSkillPreview(tacticalSkillName));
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
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    window.removeEventListener("resize", resizeCanvas);
  };

  container.querySelector("#world-exit-btn")?.addEventListener("click", () => {
    persistAutoSave();
    cleanup();
    props.onExitToHub(account);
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
    const biomeChanged = sim.step(inputX, inputY, dtSec);
    if (biomeChanged) {
      persistAutoSave();
      syncLogDom();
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

    const originScreenX = viewW / 2 - cameraX;
    const originScreenY = viewH / 2 - cameraY;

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

    const playerSx = originScreenX + sim.playerX * TILE_PX;
    const playerSy = originScreenY + sim.playerY * TILE_PX;

    if (sim.dashTimer > 0) {
      ctx.save();
      ctx.strokeStyle = "rgba(56, 189, 248, 0.85)";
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

    drawMinimap(viewW);

    biomeEl.textContent = getBiomeName(sim.currentBiome);
    coordsEl.textContent = `(${Math.floor(sim.playerX)}, ${Math.floor(sim.playerY)})`;
    hpTextEl.textContent = `${sim.slot.stats.hp}/${sim.slot.stats.maxHp}`;
    hpBarEl.style.width = `${Math.round((sim.slot.stats.hp / sim.slot.stats.maxHp) * 100)}%`;
    stTextEl.textContent = `${sim.slot.stats.stamina}/${sim.slot.stats.maxStamina}`;
    stBarEl.style.width = `${Math.round((sim.slot.stats.stamina / sim.slot.stats.maxStamina) * 100)}%`;

    dashBtn.disabled = sim.dashCooldown > 0 || sim.staminaFloat < DASH_STAMINA_COST;
    dashBtn.textContent =
      sim.dashCooldown > 0
        ? `Dash (${sim.dashCooldown.toFixed(1)}s)`
        : `Dash [Space]`;

    const nearby = sim.findNearestPoi();
    if (nearby) {
      interactBtn.disabled = false;
      poiPromptEl.textContent = `[E] ${nearby.poi.label}${nearby.visited ? " (Claimed)" : ""}`;
      poiPromptEl.classList.remove("hidden");
    } else {
      interactBtn.disabled = true;
      poiPromptEl.classList.add("hidden");
    }

    if (sim.dashCooldown > DASH_COOLDOWN_SEC) {
      sim.dashCooldown = DASH_COOLDOWN_SEC;
    }

    rafId = requestAnimationFrame(renderFrame);
  };

  resizeCanvas();
  syncLogDom();
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("resize", resizeCanvas);
  rafId = requestAnimationFrame(renderFrame);

  return cleanup;
}
