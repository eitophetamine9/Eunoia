import "./styles/main.css";
import {
  ASSET_MANIFEST,
  getAssetsByCategory,
  renderPlaceholderSvg,
  type AssetCategory
} from "./assets/manifest";
import { loadWasmBridge } from "./wasm/bridge";

const CATEGORIES: AssetCategory[] = [
  "race",
  "class",
  "boss",
  "enemy",
  "companion",
  "biome",
  "hazard",
  "poi",
  "ui",
  "dice"
];

async function bootstrap(): Promise<void> {
  const root = document.getElementById("app");
  if (!root) {
    return;
  }

  let wasmStatus = "Loading Rust WASM engine...";
  try {
    const bridge = await loadWasmBridge();
    wasmStatus = `${bridge.engineInfo.name} v${bridge.engineInfo.version} WASM ready (${bridge.engineInfo.assetCount} manifest assets, ${bridge.engineInfo.tileSize}px tile grid)`;
  } catch (err) {
    wasmStatus = err instanceof Error ? err.message : "WASM initialization failed";
  }

  const previewItems = [
    ...getAssetsByCategory("race"),
    ...getAssetsByCategory("boss"),
    ...getAssetsByCategory("dice")
  ];

  root.innerHTML = `
    <main class="mx-auto flex min-h-screen max-w-5xl flex-col gap-6 px-4 py-8 sm:px-6">
      <header class="rounded-xl border border-zinc-800 bg-zinc-900/70 p-6">
        <p class="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">Section 1 Bootstrap</p>
        <h1 class="mt-2 text-3xl font-bold tracking-tight text-zinc-100">Eunioa</h1>
        <p class="mt-2 text-sm text-zinc-400">${wasmStatus}</p>
      </header>
      <section class="grid grid-cols-2 gap-3 sm:grid-cols-5">
        ${CATEGORIES.map((category) => {
          const count = getAssetsByCategory(category).length;
          return `<div class="rounded-lg border border-zinc-800 bg-zinc-900/50 p-3">
            <div class="text-xs uppercase tracking-wider text-zinc-400">${category}</div>
            <div class="mt-1 text-xl font-semibold text-amber-300">${count}</div>
          </div>`;
        }).join("")}
      </section>
      <section class="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
        <h2 class="text-sm font-semibold uppercase tracking-wider text-zinc-300">Manifest Placeholder Preview (${ASSET_MANIFEST.entries.length} Total)</h2>
        <div class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6">
          ${previewItems
            .map(
              (entry) => `
            <div class="flex flex-col items-center gap-2 rounded-lg border border-zinc-800/80 bg-zinc-950/70 p-3 text-center">
              ${renderPlaceholderSvg(entry, 44)}
              <span class="text-xs font-medium text-zinc-200">${entry.label}</span>
              <span class="text-[10px] text-zinc-500">${entry.frameWidth}x${entry.frameHeight}</span>
            </div>`
            )
            .join("")}
        </div>
      </section>
    </main>
  `;
}

void bootstrap();
