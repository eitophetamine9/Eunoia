import { getAsset, getAssetsByCategory, renderPlaceholderSvg } from "../assets/manifest.ts";
import { DEV_ACCOUNT_PASSWORD, DEV_ACCOUNT_USERNAME } from "../auth/devAccount.ts";
import type { AuthService } from "../auth/service.ts";
import type { AccountRecord, CharacterStats } from "../auth/types.ts";
import { localBuildCalculator, STARTER_CLASSES } from "../campaign/roster.ts";
import { escapeHtml } from "../utils/sanitize.ts";
import type { WorldGenerator } from "../wasm/bridge.ts";
import { CHUNK_SIZE } from "../world/engine.ts";
import { hydrateArtworkSlots, renderArtworkShowcaseHtml } from "./artwork.ts";
import { PLAYABLE_RACES } from "./races.ts";
import { BIOME_SCENES } from "./scenes.ts";
import { renderTutorialInteractiveBody, wireTutorialContainer } from "./tutorial.ts";

export interface LandingPageProps {
  wasmStatus: string;
  wasmReady: boolean;
  authService: AuthService;
  worldGenerator: WorldGenerator;
  localAccountCount: number;
  onAuthenticated: (account: AccountRecord) => void;
  onUseDevAccount: () => void;
}

type AuthTab = "signin" | "register";

const PREVIEW_PALETTES: Record<
  string,
  { floorA: string; floorB: string; path: string; wall: string; wallTop: string; mote: string }
> = {
  biome_ashen_citadel: {
    floorA: "#16141d",
    floorB: "#1c1925",
    path: "#2b2638",
    wall: "#0c0b10",
    wallTop: "#3d374e",
    mote: "#b4a3d8"
  },
  biome_whispering_glade: {
    floorA: "#0d1f1b",
    floorB: "#122924",
    path: "#1d3d35",
    wall: "#07120f",
    wallTop: "#2c5a4f",
    mote: "#7dd3c0"
  },
  biome_sunken_forge: {
    floorA: "#21130c",
    floorB: "#2a180f",
    path: "#402415",
    wall: "#120905",
    wallTop: "#6d3b1e",
    mote: "#f59e0b"
  },
  biome_fetid_mire: {
    floorA: "#141d0e",
    floorB: "#1a2612",
    path: "#293a1a",
    wall: "#0a0f07",
    wallTop: "#445c26",
    mote: "#a3e635"
  }
};

export function mountLandingPage(container: HTMLElement, props: LandingPageProps): () => void {
  let activeTab: AuthTab = props.localAccountCount > 0 ? "signin" : "register";
  let selectedRaceId = PLAYABLE_RACES[0].assetId;
  let selectedClassId = STARTER_CLASSES[0].id;
  let prevLandingStats: CharacterStats | null = null;
  let previewBiomeId = BIOME_SCENES[0].biomeId;
  let errorMessage = "";
  let usernameDraft = "";
  let rafId = 0;

  const warningAsset = getAsset("ui_warning_unrecoverable");
  const warningSvg = warningAsset ? renderPlaceholderSvg(warningAsset, 22) : "";
  const diceAssets = getAssetsByCategory("dice");
  const reducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

  const stopLoops = (): void => {
    if (rafId !== 0) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  const LANDING_STAT_SPECS: { key: keyof CharacterStats; label: string; max: number; suffix: string }[] = [
    { key: "maxHp", label: "Max HP", max: 165, suffix: "" },
    { key: "maxStamina", label: "Stamina", max: 125, suffix: "" },
    { key: "armor", label: "Armor", max: 22, suffix: "" },
    { key: "attack", label: "Attack", max: 24, suffix: "" },
    { key: "agility", label: "Agility", max: 22, suffix: "" },
    { key: "perception", label: "Perception", max: 22, suffix: "" },
    { key: "critSetup", label: "Crit Setup", max: 22, suffix: "" },
    { key: "hazardResist", label: "Hazard Resistance", max: 50, suffix: "%" }
  ];

  const renderLineageBioHtml = (): string => {
    const race = PLAYABLE_RACES.find((r) => r.assetId === selectedRaceId) ?? PLAYABLE_RACES[0];
    const cls = STARTER_CLASSES.find((c) => c.id === selectedClassId) ?? STARTER_CLASSES[0];

    return `
      <div class="eunioa-panel-fade space-y-5">
        <div class="grid grid-cols-5 items-end gap-3">
          <div class="col-span-3">
            ${renderArtworkShowcaseHtml(race.assetId, "race", race.name, race.epithet)}
          </div>
          <div class="col-span-2">
            ${renderArtworkShowcaseHtml(cls.id, "class", cls.name, cls.role, true)}
          </div>
        </div>
        <p class="text-sm leading-relaxed text-[#a8a090]">${escapeHtml(race.summary)}</p>
        <ul class="space-y-1.5 border-t border-[#262420] pt-4 text-xs text-[#c8bfad]">
          ${race.traits
            .map(
              (t) =>
                `<li class="flex items-center gap-2"><span class="h-1 w-1 bg-[#c9963b]"></span><span>${escapeHtml(t)}</span></li>`
            )
            .join("")}
        </ul>
      </div>
    `;
  };

  const renderLineagePanelShell = (): string => `
    <div class="grid grid-cols-1 gap-8 border-t border-[#262420] pt-8 lg:grid-cols-12">
      <div id="lineage-bio-host" class="lg:col-span-5">
        ${renderLineageBioHtml()}
      </div>

      <div class="space-y-4 lg:col-span-7">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="font-mono text-[10px] uppercase tracking-[0.2em] text-[#8d8577]">Preview with starter class</span>
          <div class="flex flex-wrap gap-1.5" role="group" aria-label="Preview starter class">
            ${STARTER_CLASSES.map(
              (cls) => `
              <button
                type="button"
                data-landing-class="${cls.id}"
                class="border px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider transition ${
                  selectedClassId === cls.id
                    ? "border-[#c9963b] bg-[#c9963b]/15 text-[#f0cf88]"
                    : "border-[#262420] bg-[#0d0d10] text-[#8d8577] hover:text-[#ece3d1]"
                }"
              >
                ${escapeHtml(cls.name)}
              </button>`
            ).join("")}
          </div>
        </div>

        <div id="lineage-stat-bars" class="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          ${LANDING_STAT_SPECS.map(
            (spec) => `
            <div class="border border-[#24221e] bg-[#0e0e12] px-4 py-3" data-landing-stat="${spec.key}">
              <div class="flex items-center justify-between text-xs">
                <span class="text-[#9e9687]">${escapeHtml(spec.label)}</span>
                <div class="flex items-center gap-1.5">
                  <span data-stat-delta class="font-mono text-[10px] font-bold"></span>
                  <span data-stat-num class="font-mono font-bold text-[#ece3d1]">0${spec.suffix}</span>
                </div>
              </div>
              <div class="mt-2 h-1.5 w-full overflow-hidden bg-[#1d1c19]">
                <div data-stat-bar class="eunioa-stat-fill h-full bg-[#c9963b]" style="width: 0%"></div>
              </div>
            </div>`
          ).join("")}
        </div>
      </div>
    </div>
  `;

  const syncLineageStats = (animate: boolean): void => {
    const statsRes = localBuildCalculator.computeBuildStats(selectedRaceId, selectedClassId, null);
    if (!statsRes.ok) {
      return;
    }
    const nextStats = statsRes.stats;
    for (const spec of LANDING_STAT_SPECS) {
      const row = container.querySelector<HTMLElement>(`[data-landing-stat="${spec.key}"]`);
      if (!row) {
        continue;
      }
      const numEl = row.querySelector<HTMLElement>("[data-stat-num]");
      const deltaEl = row.querySelector<HTMLElement>("[data-stat-delta]");
      const barEl = row.querySelector<HTMLElement>("[data-stat-bar]");
      const nextVal = nextStats[spec.key];
      const prevVal = prevLandingStats ? prevLandingStats[spec.key] : nextVal;
      const delta = nextVal - prevVal;
      const pct = Math.min(100, Math.round((nextVal / spec.max) * 100));

      if (barEl) {
        barEl.style.width = `${pct}%`;
      }
      if (numEl) {
        if (!animate || reducedMotion || prevVal === nextVal) {
          numEl.textContent = `${nextVal}${spec.suffix}`;
        } else {
          const start = performance.now();
          const tickNum = (now: number): void => {
            if (!numEl.isConnected) return;
            const t = Math.min(1, (now - start) / 240);
            const cur = Math.round(prevVal + (nextVal - prevVal) * (1 - Math.pow(1 - t, 3)));
            numEl.textContent = `${cur}${spec.suffix}`;
            if (t < 1) requestAnimationFrame(tickNum);
          };
          requestAnimationFrame(tickNum);
        }
      }
      if (deltaEl) {
        deltaEl.classList.remove("eunioa-stat-delta");
        if (animate && delta !== 0) {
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
    prevLandingStats = { ...nextStats };
  };

  const renderAuthLedger = (): string => `
    <div class="border border-[#332e26] bg-[#0d0d10] shadow-2xl shadow-black/80">
      <div class="h-px w-full bg-gradient-to-r from-transparent via-[#c9963b]/70 to-transparent"></div>
      <div class="p-6 sm:p-8">
        <div class="grid grid-cols-2 border-b border-[#262420]" role="tablist" aria-label="Archive access mode">
          <button
            type="button"
            role="tab"
            aria-selected="${activeTab === "signin"}"
            data-auth-tab="signin"
            class="border-b-2 pb-3 text-xs font-bold uppercase tracking-[0.2em] transition ${
              activeTab === "signin"
                ? "border-[#c9963b] text-[#ece3d1]"
                : "border-transparent text-[#7c7568] hover:text-[#c8bfad]"
            }"
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected="${activeTab === "register"}"
            data-auth-tab="register"
            class="border-b-2 pb-3 text-xs font-bold uppercase tracking-[0.2em] transition ${
              activeTab === "register"
                ? "border-[#c9963b] text-[#ece3d1]"
                : "border-transparent text-[#7c7568] hover:text-[#c8bfad]"
            }"
          >
            Create account
          </button>
        </div>

        <div class="mt-5 flex items-start gap-3 border-l-2 border-[#9f2c2c] bg-[#180d0e] px-3.5 py-3 text-xs leading-relaxed text-[#e5c2c2]">
          ${warningSvg}
          <p>
            <strong class="uppercase tracking-wider text-[#f39c9c]">No email, no password reset.</strong>
            Accounts use only a username and password. If lost, they cannot be recovered.
          </p>
        </div>

        <form id="auth-form" class="mt-6 space-y-4" novalidate>
          <div>
            <label for="auth-username" class="block text-[11px] font-semibold uppercase tracking-[0.18em] text-[#a8a090]">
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
              placeholder="Warden_Arden"
              class="mt-1.5 w-full border border-[#2d2a24] bg-[#08080a] px-3.5 py-2.5 text-sm text-[#ece3d1] placeholder-[#5e584d] transition focus:border-[#c9963b]"
            />
          </div>

          <div>
            <label for="auth-password" class="block text-[11px] font-semibold uppercase tracking-[0.18em] text-[#a8a090]">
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
              class="mt-1.5 w-full border border-[#2d2a24] bg-[#08080a] px-3.5 py-2.5 text-sm text-[#ece3d1] placeholder-[#5e584d] transition focus:border-[#c9963b]"
            />
          </div>

          ${
            activeTab === "register"
              ? `
            <div>
              <label for="auth-confirm-password" class="block text-[11px] font-semibold uppercase tracking-[0.18em] text-[#a8a090]">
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
                placeholder="Re-enter password"
                class="mt-1.5 w-full border border-[#2d2a24] bg-[#08080a] px-3.5 py-2.5 text-sm text-[#ece3d1] placeholder-[#5e584d] transition focus:border-[#c9963b]"
              />
            </div>
            <label class="flex cursor-pointer items-start gap-2.5 border border-[#24221e] bg-[#09090c] p-3 text-xs text-[#a8a090]">
              <input
                id="auth-ack-unrecoverable"
                name="acknowledgedUnrecoverable"
                type="checkbox"
                class="mt-0.5 h-4 w-4 border-[#3a342a] bg-[#08080a] accent-[#c9963b]"
              />
              <span>
                I understand my account is saved only in this browser with no email or reset option, and cannot be recovered if lost.
              </span>
            </label>`
              : ""
          }

          ${
            errorMessage
              ? `<div role="alert" aria-live="assertive" class="border border-[#9f2c2c] bg-[#1a0c0d] px-3.5 py-2.5 text-xs text-[#f5b7b7]">${escapeHtml(errorMessage)}</div>`
              : ""
          }

          <button
            type="submit"
            ${props.wasmReady ? "" : "disabled"}
            class="w-full border border-[#d9a441] bg-[#c9963b] px-4 py-3 text-xs font-bold uppercase tracking-[0.2em] text-[#09090b] transition hover:-translate-y-0.5 hover:bg-[#d8a74c] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-45"
          >
            ${activeTab === "signin" ? "Sign in & play" : "Create account"}
          </button>

          <div class="flex items-center justify-between pt-1 text-[11px] text-[#726b5e]">
            <span>Secured locally in this browser</span>
            <span>${props.localAccountCount} saved ${props.localAccountCount === 1 ? "account" : "accounts"}</span>
          </div>
        </form>

        <div class="mt-6 border-t border-[#262420] pt-5">
          <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div class="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#c9963b]">Quick demo account</div>
              <div class="mt-0.5 font-mono text-xs text-[#a8a090]">${escapeHtml(DEV_ACCOUNT_USERNAME)} / ${escapeHtml(DEV_ACCOUNT_PASSWORD)}</div>
            </div>
            <button
              id="dev-quick-signin-btn"
              type="button"
              ${props.wasmReady ? "" : "disabled"}
              class="shrink-0 border border-[#4a4133] bg-[#141311] px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#e5dcc8] transition hover:border-[#c9963b] hover:text-[#f4d084] disabled:opacity-45"
            >
              Try demo account
            </button>
          </div>
        </div>
      </div>
    </div>
  `;

  const startCanvasLoops = (): void => {
    stopLoops();
    const ashCanvas = container.querySelector<HTMLCanvasElement>("#hero-ash-canvas");
    const previewCanvas = container.querySelector<HTMLCanvasElement>("#world-preview-canvas");

    const motes = Array.from({ length: 34 }, (_, i) => ({
      x: ((i * 73) % 100) / 100,
      y: ((i * 41) % 100) / 100,
      vx: (((i % 7) - 3) * 0.008) / 60,
      vy: (-0.012 - (i % 5) * 0.004) / 60,
      size: 1.2 + (i % 3) * 0.7,
      alpha: 0.18 + (i % 4) * 0.1
    }));

    const drawPreviewWorld = (timeSec: number): void => {
      if (!previewCanvas) {
        return;
      }
      const rect = previewCanvas.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) {
        return;
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.floor(rect.width * dpr);
      const targetH = Math.floor(rect.height * dpr);
      if (previewCanvas.width !== targetW || previewCanvas.height !== targetH) {
        previewCanvas.width = targetW;
        previewCanvas.height = targetH;
      }

      const ctx = previewCanvas.getContext("2d");
      if (!ctx) {
        return;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const viewW = rect.width;
      const viewH = rect.height;
      const tilePx = 30;
      const chunk = props.worldGenerator.generateChunk(104201, previewBiomeId, 0, 0);
      const pal = PREVIEW_PALETTES[previewBiomeId] ?? PREVIEW_PALETTES.biome_ashen_citadel;

      const driftX = reducedMotion ? 0 : Math.sin(timeSec * 0.35) * 1.4;
      const driftY = reducedMotion ? 0 : Math.cos(timeSec * 0.28) * 1.0;
      const focusX = (7.5 + driftX) * tilePx;
      const focusY = (7.5 + driftY) * tilePx;
      const ox = viewW / 2 - focusX;
      const oy = viewH / 2 - focusY;

      ctx.fillStyle = "#08080a";
      ctx.fillRect(0, 0, viewW, viewH);

      for (let ty = 0; ty < CHUNK_SIZE; ty += 1) {
        for (let tx = 0; tx < CHUNK_SIZE; tx += 1) {
          const tile = chunk.tiles[ty * CHUNK_SIZE + tx];
          const sx = Math.floor(ox + tx * tilePx);
          const sy = Math.floor(oy + ty * tilePx);
          const dist = Math.hypot(tx - 7.5, ty - 7.5);
          if (dist > 7.2) {
            continue;
          }

          if (tile === "wall") {
            ctx.fillStyle = pal.wall;
            ctx.fillRect(sx, sy, tilePx, tilePx);
            ctx.fillStyle = pal.wallTop;
            ctx.fillRect(sx + 2, sy + 2, tilePx - 4, tilePx - 9);
          } else if (tile === "path") {
            ctx.fillStyle = pal.path;
            ctx.fillRect(sx, sy, tilePx, tilePx);
          } else {
            ctx.fillStyle = (tx + ty) % 2 === 0 ? pal.floorA : pal.floorB;
            ctx.fillRect(sx, sy, tilePx, tilePx);
          }

          if (dist > 5.2) {
            ctx.fillStyle = "rgba(8, 8, 10, 0.58)";
            ctx.fillRect(sx, sy, tilePx + 1, tilePx + 1);
          }
        }
      }

      for (const poi of chunk.pois) {
        const sx = ox + (poi.localX + 0.5) * tilePx;
        const sy = oy + (poi.localY + 0.5) * tilePx;
        const entry = getAsset(poi.assetId);
        if (poi.kind === "campfire") {
          const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 68 + Math.sin(timeSec * 5) * 5);
          glow.addColorStop(0, "rgba(217, 164, 65, 0.32)");
          glow.addColorStop(1, "rgba(217, 164, 65, 0)");
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(sx, sy, 74, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = entry?.placeholder.bg ?? "#3a342a";
        ctx.strokeStyle = entry?.placeholder.border ?? "#c9963b";
        ctx.lineWidth = 2;
        ctx.fillRect(sx - 11, sy - 11, 22, 22);
        ctx.strokeRect(sx - 11, sy - 11, 22, 22);
        ctx.fillStyle = entry?.placeholder.fg ?? "#ece3d1";
        ctx.font = '700 9px "JetBrains Mono", monospace';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(entry?.placeholder.glyph ?? "?", sx, sy + 0.5);
      }

      const px = ox + 7.5 * tilePx;
      const py = oy + 7.5 * tilePx;
      ctx.fillStyle = "#334155";
      ctx.strokeStyle = "#e5dcc8";
      ctx.lineWidth = 2;
      ctx.fillRect(px - 11, py - 11, 22, 22);
      ctx.strokeRect(px - 11, py - 11, 22, 22);
      ctx.fillStyle = "#f8fafc";
      ctx.font = '700 9px "JetBrains Mono", monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("HM", px, py + 0.5);

      const edgeVignette = ctx.createRadialGradient(
        viewW / 2,
        viewH / 2,
        Math.min(viewW, viewH) * 0.25,
        viewW / 2,
        viewH / 2,
        Math.max(viewW, viewH) * 0.62
      );
      edgeVignette.addColorStop(0, "rgba(8, 8, 10, 0)");
      edgeVignette.addColorStop(1, "rgba(8, 8, 10, 0.92)");
      ctx.fillStyle = edgeVignette;
      ctx.fillRect(0, 0, viewW, viewH);
    };

    const tick = (nowMs: number): void => {
      const t = nowMs / 1000;

      if (ashCanvas && !reducedMotion) {
        const rect = ashCanvas.getBoundingClientRect();
        if (rect.width > 10 && rect.height > 10) {
          if (ashCanvas.width !== Math.floor(rect.width) || ashCanvas.height !== Math.floor(rect.height)) {
            ashCanvas.width = Math.floor(rect.width);
            ashCanvas.height = Math.floor(rect.height);
          }
          const actx = ashCanvas.getContext("2d");
          if (actx) {
            actx.clearRect(0, 0, ashCanvas.width, ashCanvas.height);
            for (const m of motes) {
              m.x = (m.x + m.vx + 1) % 1;
              m.y = (m.y + m.vy + 1) % 1;
              actx.fillStyle = `rgba(229, 220, 200, ${m.alpha})`;
              actx.beginPath();
              actx.arc(m.x * ashCanvas.width, m.y * ashCanvas.height, m.size, 0, Math.PI * 2);
              actx.fill();
            }
          }
        }
      }

      drawPreviewWorld(t);
      if (!reducedMotion) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
  };

  const wireAuthHandlers = (): void => {
    container.querySelectorAll<HTMLButtonElement>("[data-auth-tab]").forEach((button) => {
      button.addEventListener("click", () => {
        const nextTab = button.dataset.authTab as AuthTab | undefined;
        if (nextTab && nextTab !== activeTab) {
          activeTab = nextTab;
          errorMessage = "";
          const authHost = container.querySelector<HTMLElement>("#archive-auth-host");
          if (authHost) {
            authHost.innerHTML = renderAuthLedger();
            wireAuthHandlers();
          }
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
          const authHost = container.querySelector<HTMLElement>("#archive-auth-host");
          if (authHost) {
            authHost.innerHTML = renderAuthLedger();
            wireAuthHandlers();
          }
          return;
        }
        stopLoops();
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
        const authHost = container.querySelector<HTMLElement>("#archive-auth-host");
        if (authHost) {
          authHost.innerHTML = renderAuthLedger();
          wireAuthHandlers();
        }
        return;
      }
      stopLoops();
      props.onAuthenticated(result.account);
    });
  };

  const wireLineageHandlers = (): void => {
    const refreshBio = (): void => {
      const bioHost = container.querySelector<HTMLElement>("#lineage-bio-host");
      if (bioHost) {
        bioHost.innerHTML = renderLineageBioHtml();
        hydrateArtworkSlots(bioHost);
      }
    };

    container.querySelectorAll<HTMLButtonElement>("[data-lineage-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextRace = btn.dataset.lineageTab;
        if (nextRace && nextRace !== selectedRaceId) {
          selectedRaceId = nextRace;
          container.querySelectorAll<HTMLButtonElement>("[data-lineage-tab]").forEach((tab) => {
            const active = tab.dataset.lineageTab === selectedRaceId;
            tab.setAttribute("aria-selected", String(active));
            tab.classList.toggle("border-[#c9963b]", active);
            tab.classList.toggle("text-[#ece3d1]", active);
            tab.classList.toggle("border-transparent", !active);
            tab.classList.toggle("text-[#7c7568]", !active);
          });
          refreshBio();
          syncLineageStats(true);
        }
      });
    });

    container.querySelectorAll<HTMLButtonElement>("[data-landing-class]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextClass = btn.dataset.landingClass;
        if (nextClass && nextClass !== selectedClassId) {
          selectedClassId = nextClass;
          container.querySelectorAll<HTMLButtonElement>("[data-landing-class]").forEach((b) => {
            const active = b.dataset.landingClass === selectedClassId;
            b.classList.toggle("border-[#c9963b]", active);
            b.classList.toggle("bg-[#c9963b]/15", active);
            b.classList.toggle("text-[#f0cf88]", active);
            b.classList.toggle("border-[#262420]", !active);
            b.classList.toggle("bg-[#0d0d10]", !active);
            b.classList.toggle("text-[#8d8577]", !active);
          });
          refreshBio();
          syncLineageStats(true);
        }
      });
    });

    const bioHost = container.querySelector<HTMLElement>("#lineage-bio-host");
    if (bioHost) {
      hydrateArtworkSlots(bioHost);
    }
    syncLineageStats(false);
  };

  const render = (): void => {
    container.innerHTML = `
      <div class="min-h-screen bg-[#08080a] text-[#e5dcc8]">
        <a
          href="#archive-gate"
          class="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:bg-[#c9963b] focus:px-3 focus:py-2 focus:text-xs focus:font-bold focus:text-[#08080a]"
        >
          Skip to archive gate
        </a>

        <header class="fixed inset-x-0 top-0 z-30 border-b border-white/10 bg-[#08080a]/75 backdrop-blur-md">
          <div class="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
            <a href="#top" class="font-serif text-lg font-bold tracking-[0.22em] text-[#ece3d1] transition hover:text-[#c9963b]">
              EUNIOA
            </a>
            <nav class="hidden items-center gap-7 text-xs font-medium uppercase tracking-[0.16em] text-[#a8a090] md:flex" aria-label="Primary">
              <a href="#world-preview" class="transition hover:text-[#ece3d1]">World</a>
              <a href="#how-to-play" class="transition hover:text-[#ece3d1]">How to Play</a>
              <a href="#sovereigns" class="transition hover:text-[#ece3d1]">Bosses</a>
              <a href="#lineages" class="transition hover:text-[#ece3d1]">Races</a>
              <a href="#archive-gate" class="transition hover:text-[#ece3d1]">Account</a>
            </nav>
            <div class="flex items-center gap-3">
              <span
                role="status"
                class="hidden font-mono text-[11px] ${props.wasmReady ? "text-[#8ea895]" : "text-[#d98a8a]"} sm:inline"
              >
                ${escapeHtml(props.wasmStatus)}
              </span>
              <a
                href="#archive-gate"
                class="border border-[#c9963b]/70 bg-[#c9963b]/15 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#f0cf88] transition hover:bg-[#c9963b] hover:text-[#08080a]"
              >
                Play now
              </a>
            </div>
          </div>
        </header>

        <main id="top">
          <section class="relative flex min-h-[100svh] items-end overflow-hidden bg-[#08080a] pb-16 pt-28 sm:pb-24" aria-labelledby="hero-title">
            <img
              src="/assets/scenes/photo-f61769724.jpg"
              srcset="/assets/scenes/photo-f61769724-500.jpg 500w, /assets/scenes/photo-f61769724-960.jpg 960w, /assets/scenes/photo-f61769724-1280.jpg 1280w, /assets/scenes/photo-f61769724.jpg 1920w"
              sizes="100vw"
              width="1920"
              height="1280"
              alt="Misty northern mountain pines shrouded in cold grey twilight"
              fetchpriority="high"
              decoding="async"
              data-source="stand-in"
              class="pointer-events-none absolute inset-0 h-full w-full object-cover object-center brightness-[0.36] contrast-[1.15] saturate-[0.6]"
            />
            <div class="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#08080a] via-[#08080a]/45 to-[#08080a]/70"></div>
            <canvas id="hero-ash-canvas" class="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true"></canvas>

            <div class="relative z-10 mx-auto w-full max-w-6xl px-5 sm:px-8">
              <div class="max-w-3xl space-y-6">
                <p class="font-mono text-xs uppercase tracking-[0.28em] text-[#c9963b]">
                  Real-Time Open-Exploration Roguelike
                </p>
                <h1 id="hero-title" class="font-serif text-5xl font-bold tracking-[0.14em] text-[#f3ecdd] sm:text-7xl lg:text-8xl">
                  EUNIOA
                </h1>
                <p class="max-w-xl font-serif text-xl leading-relaxed text-[#d7ccb8] sm:text-2xl">
                  Strategy decides every fight. Dice decide only fate.
                </p>
                <p class="max-w-xl text-sm leading-relaxed text-[#a8a090]">
                  Explore four interconnected biomes in real time. Manage stamina, aggro ranges, and positioning, talk to characters in the world, and run up to five active campaigns at once.
                </p>
                <div class="flex flex-wrap items-center gap-4 pt-2">
                  <a
                    href="#archive-gate"
                    class="border border-[#d9a441] bg-[#c9963b] px-6 py-3.5 text-xs font-bold uppercase tracking-[0.2em] text-[#08080a] transition hover:-translate-y-0.5 hover:bg-[#d8a74c] active:translate-y-0"
                  >
                    Start playing
                  </a>
                  <a
                    href="#how-to-play"
                    class="border border-[#4a4439] bg-[#08080a]/70 px-6 py-3.5 text-xs font-bold uppercase tracking-[0.2em] text-[#e5dcc8] transition hover:-translate-y-0.5 hover:border-[#c9963b] hover:text-[#f0cf88]"
                  >
                    How to play
                  </a>
                </div>
              </div>
            </div>
          </section>

          <section id="world-preview" class="border-t border-[#1e1c18] bg-[#0a0a0d] py-20 sm:py-28" aria-labelledby="world-heading">
            <div class="mx-auto max-w-6xl px-5 sm:px-8">
              <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p class="font-mono text-[11px] uppercase tracking-[0.24em] text-[#c9963b]">Live world preview</p>
                  <h2 id="world-heading" class="mt-2 font-serif text-3xl font-bold text-[#ece3d1] sm:text-4xl">
                    Open exploration, tactical combat
                  </h2>
                </div>
                <div class="flex flex-wrap gap-1.5 lg:flex-nowrap" role="group" aria-label="Preview biome selector">
                  ${BIOME_SCENES.map(
                    (s) => `
                    <button
                      type="button"
                      data-preview-biome="${s.biomeId}"
                      class="shrink-0 border px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider transition ${
                        previewBiomeId === s.biomeId
                          ? "border-[#c9963b] bg-[#c9963b]/15 text-[#f0cf88]"
                          : "border-[#262420] bg-[#0d0d10] text-[#8d8577] hover:text-[#e5dcc8]"
                      }"
                    >
                      ${escapeHtml(s.biomeName)}
                    </button>`
                  ).join("")}
                </div>
              </div>

              <div class="mt-10 grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
                <div class="lg:col-span-7">
                  <div class="aspect-[16/10] w-full overflow-hidden border border-[#2d2a24] bg-[#08080a]">
                    <canvas id="world-preview-canvas" class="block h-full w-full" aria-label="Live procedural biome canvas preview"></canvas>
                  </div>
                </div>

                <div class="space-y-6 lg:col-span-5">
                  <div class="border-l border-[#3a342a] pl-5">
                    <div class="font-mono text-[11px] uppercase tracking-[0.2em] text-[#c9963b]">01 / Real-time exploration</div>
                    <p class="mt-1.5 text-sm leading-relaxed text-[#a8a090]">
                      Move freely across procedural biomes with WASD or a mobile thumb stick. Watch enemy aggro rings, inspect landmarks, and rest by campfires.
                    </p>
                  </div>

                  <div class="border-l border-[#3a342a] pl-5">
                    <div class="font-mono text-[11px] uppercase tracking-[0.2em] text-[#c9963b]">02 / Consistent combat</div>
                    <p class="mt-1.5 text-sm leading-relaxed text-[#a8a090]">
                      Standard strikes, guards, armor mitigation, and cooldowns rely strictly on your stats and positioning—never random miss rolls.
                    </p>
                  </div>

                  <div class="border-l border-[#3a342a] pl-5">
                    <div class="font-mono text-[11px] uppercase tracking-[0.2em] text-[#c9963b]">03 / Five D&amp;D dice triggers</div>
                    <p class="mt-1.5 text-sm leading-relaxed text-[#a8a090]">
                      Dice roll only on True Crits, Companion Contracts, Fate Breaches, Relic Awakenings, and Last Stand.
                    </p>
                    <div class="mt-4 flex flex-wrap items-center gap-3">
                      ${diceAssets
                        .map(
                          (die) => `
                        <div class="flex items-center gap-2 border border-[#262420] bg-[#0d0d10] px-2.5 py-1.5">
                          ${renderPlaceholderSvg(die, 22)}
                          <span class="font-mono text-[11px] text-[#d7ccb8]">${escapeHtml(die.placeholder.glyph)}</span>
                        </div>`
                        )
                        .join("")}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section id="how-to-play" class="border-t border-[#1e1c18] bg-[#0c0c0f] py-20 sm:py-28" aria-labelledby="tutorial-heading">
            <div class="mx-auto max-w-6xl px-5 sm:px-8">
              <div class="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p class="font-mono text-[11px] uppercase tracking-[0.24em] text-[#c9963b]">How to play</p>
                  <h2 id="tutorial-heading" class="mt-2 font-serif text-3xl font-bold text-[#ece3d1] sm:text-4xl">
                    Quick guide to Eunioa
                  </h2>
                </div>
                <p class="text-xs text-[#8d8577]">Four short chapters—also available anytime inside the game.</p>
              </div>

              <div id="landing-tutorial-host" class="mt-10 border border-[#2d2a24] bg-[#0d0d10] p-5 sm:p-8">
                ${renderTutorialInteractiveBody(0)}
              </div>
            </div>
          </section>

          <section id="sovereigns" class="border-t border-[#1e1c18] bg-[#08080a] py-20 sm:py-28" aria-labelledby="sovereigns-heading">
            <div class="mx-auto max-w-6xl px-5 sm:px-8">
              <p class="font-mono text-[11px] uppercase tracking-[0.24em] text-[#c9963b]">Four biomes</p>
              <h2 id="sovereigns-heading" class="mt-2 font-serif text-3xl font-bold text-[#ece3d1] sm:text-4xl">
                The four bosses
              </h2>

              <div class="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2">
                ${BIOME_SCENES.map((scene) => {
                  const bossAsset = getAsset(scene.bossId);
                  return `
                    <article class="group relative aspect-[16/10] overflow-hidden border border-[#262420] bg-[#0d0d10]">
                      <img
                        src="${scene.imageSrc}"
                        srcset="${scene.imageSrcSet}"
                        sizes="(max-width: 767px) 100vw, 50vw"
                        width="1280"
                        height="853"
                        alt="${escapeHtml(scene.alt)}"
                        loading="lazy"
                        decoding="async"
                        data-source="stand-in"
                        class="h-full w-full object-cover brightness-[0.48] contrast-[1.1] saturate-[0.72] transition duration-500 group-hover:scale-[1.03]"
                      />
                      <div class="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#08080a] via-[#08080a]/55 to-transparent"></div>
                      <div class="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5 sm:p-6">
                        <div class="min-w-0">
                          <div class="font-mono text-[10px] uppercase tracking-[0.22em] text-[#c9963b]">
                            ${escapeHtml(scene.biomeName)} &middot; ${escapeHtml(scene.raceLabel)}
                          </div>
                          <h3 class="mt-1 font-serif text-xl font-bold text-[#f3ecdd]">
                            ${escapeHtml(scene.bossName)}
                          </h3>
                          <p class="mt-1.5 text-xs leading-relaxed text-[#bdb4a3]">
                            ${escapeHtml(scene.doctrine)}
                          </p>
                        </div>
                        <div class="hidden shrink-0 border border-[#3a342a] bg-[#08080a]/85 p-1.5 sm:block">
                          ${bossAsset ? renderPlaceholderSvg(bossAsset, 38) : ""}
                        </div>
                      </div>
                    </article>`;
                }).join("")}
              </div>
            </div>
          </section>

          <section id="lineages" class="border-t border-[#1e1c18] bg-[#0c0c0f] py-20 sm:py-28" aria-labelledby="lineages-heading">
            <div class="mx-auto max-w-6xl px-5 sm:px-8">
              <div class="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p class="font-mono text-[11px] uppercase tracking-[0.24em] text-[#c9963b]">Playable races</p>
                  <h2 id="lineages-heading" class="mt-2 font-serif text-3xl font-bold text-[#ece3d1] sm:text-4xl">
                    Four races, four starter classes
                  </h2>
                </div>
                <p class="text-xs text-[#8d8577]">Defeat any boss to unlock the Custom Class Builder.</p>
              </div>

              <div class="mt-8 flex flex-wrap gap-6 border-b border-[#262420]" role="tablist" aria-label="Playable races">
                ${PLAYABLE_RACES.map(
                  (race) => `
                  <button
                    type="button"
                    role="tab"
                    aria-selected="${selectedRaceId === race.assetId}"
                    data-lineage-tab="${race.assetId}"
                    class="border-b-2 pb-3 font-serif text-sm font-bold uppercase tracking-[0.16em] transition ${
                      selectedRaceId === race.assetId
                        ? "border-[#c9963b] text-[#ece3d1]"
                        : "border-transparent text-[#7c7568] hover:text-[#c8bfad]"
                    }"
                  >
                    ${escapeHtml(race.name)}
                  </button>`
                ).join("")}
              </div>

              <div id="lineage-panel-host">
                ${renderLineagePanelShell()}
              </div>
            </div>
          </section>

          <section id="archive-gate" class="border-t border-[#1e1c18] bg-[#08080a] py-20 sm:py-28" aria-labelledby="archive-heading">
            <div class="mx-auto max-w-6xl px-5 sm:px-8">
              <div class="mx-auto max-w-xl text-center">
                <p class="font-mono text-[11px] uppercase tracking-[0.24em] text-[#c9963b]">Local account</p>
                <h2 id="archive-heading" class="mt-2 font-serif text-3xl font-bold text-[#ece3d1] sm:text-4xl">
                  Sign in or create an account
                </h2>
                <p class="mt-3 text-sm text-[#9e9687]">
                  Keep up to five active campaigns per account. Your progress, companions, and unlocked classes are saved locally in this browser.
                </p>
              </div>

              <div id="archive-auth-host" class="mx-auto mt-10 max-w-lg">
                ${renderAuthLedger()}
              </div>
            </div>
          </section>
        </main>

        <footer class="border-t border-[#1e1c18] bg-[#060608] py-8">
          <div class="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-5 text-xs text-[#6f685c] sm:flex-row sm:px-8">
            <span>Eunioa &middot; Rust WebAssembly &amp; Tailwind CSS</span>
            <span>Stand-in scenes via Wikimedia Commons (CC0 / CC BY / CC BY-SA)</span>
          </div>
        </footer>
      </div>
    `;

    container.querySelectorAll<HTMLButtonElement>("[data-preview-biome]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextBiome = btn.dataset.previewBiome;
        if (nextBiome && nextBiome !== previewBiomeId) {
          previewBiomeId = nextBiome;
          container.querySelectorAll<HTMLButtonElement>("[data-preview-biome]").forEach((b) => {
            const active = b.dataset.previewBiome === previewBiomeId;
            b.classList.toggle("border-[#c9963b]", active);
            b.classList.toggle("bg-[#c9963b]/15", active);
            b.classList.toggle("text-[#f0cf88]", active);
            b.classList.toggle("border-[#262420]", !active);
            b.classList.toggle("bg-[#0d0d10]", !active);
            b.classList.toggle("text-[#8d8577]", !active);
          });
        }
      });
    });

    wireLineageHandlers();
    wireAuthHandlers();
    const tutorialHost = container.querySelector<HTMLElement>("#landing-tutorial-host");
    if (tutorialHost) {
      wireTutorialContainer(tutorialHost, 0);
    }
    startCanvasLoops();
  };

  render();
  return stopLoops;
}
