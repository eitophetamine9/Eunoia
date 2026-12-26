import { getAsset, renderPlaceholderSvg } from "../assets/manifest.ts";
import { escapeHtml } from "../utils/sanitize.ts";

export interface ArtworkSlotSpec {
  id: string;
  kind: "race" | "class";
  filePath: string;
  recommendedSize: string;
}

export const RACE_ARTWORKS: Record<string, ArtworkSlotSpec> = {
  race_human: {
    id: "race_human",
    kind: "race",
    filePath: "/assets/portraits/races/human.png",
    recommendedSize: "256x320"
  },
  race_elf: {
    id: "race_elf",
    kind: "race",
    filePath: "/assets/portraits/races/elf.png",
    recommendedSize: "256x320"
  },
  race_dwarf: {
    id: "race_dwarf",
    kind: "race",
    filePath: "/assets/portraits/races/dwarf.png",
    recommendedSize: "256x320"
  },
  race_goblin: {
    id: "race_goblin",
    kind: "race",
    filePath: "/assets/portraits/races/goblin.png",
    recommendedSize: "256x320"
  }
};

export const CLASS_ARTWORKS: Record<string, ArtworkSlotSpec> = {
  class_warden: {
    id: "class_warden",
    kind: "class",
    filePath: "/assets/portraits/classes/warden.png",
    recommendedSize: "192x192"
  },
  class_ranger: {
    id: "class_ranger",
    kind: "class",
    filePath: "/assets/portraits/classes/ranger.png",
    recommendedSize: "192x192"
  },
  class_arcanist: {
    id: "class_arcanist",
    kind: "class",
    filePath: "/assets/portraits/classes/arcanist.png",
    recommendedSize: "192x192"
  },
  class_shadowblade: {
    id: "class_shadowblade",
    kind: "class",
    filePath: "/assets/portraits/classes/shadowblade.png",
    recommendedSize: "192x192"
  },
  class_custom: {
    id: "class_custom",
    kind: "class",
    filePath: "/assets/portraits/classes/custom.png",
    recommendedSize: "192x192"
  }
};

const probeCache = new Map<string, Promise<boolean>>();

export function getArtworkSpec(id: string, kind: "race" | "class"): ArtworkSlotSpec | null {
  return (kind === "race" ? RACE_ARTWORKS[id] : CLASS_ARTWORKS[id]) ?? null;
}

export function probeArtwork(filePath: string): Promise<boolean> {
  if (typeof Image === "undefined") {
    return Promise.resolve(false);
  }
  const cached = probeCache.get(filePath);
  if (cached) {
    return cached;
  }
  const promise = new Promise<boolean>((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img.naturalWidth > 0);
    img.onerror = () => resolve(false);
    img.src = filePath;
  });
  probeCache.set(filePath, promise);
  return promise;
}

export function renderArtworkShowcaseHtml(
  id: string,
  kind: "race" | "class",
  title: string,
  subtitle: string,
  compact = false
): string {
  const asset = getAsset(id);
  const spec = getArtworkSpec(id, kind);
  const svgSize = compact ? 52 : kind === "race" ? 78 : 60;
  const aspectClass = compact
    ? "aspect-square"
    : kind === "race"
      ? "aspect-[4/5]"
      : "aspect-square";

  return `
    <div
      data-artwork-frame="${escapeHtml(id)}"
      data-artwork-kind="${kind}"
      class="eunioa-artwork-fade group relative overflow-hidden border border-[#3a342a] bg-[#08080a] ${aspectClass}"
    >
      <div class="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,rgba(201,150,59,0.12),rgba(8,8,10,0.92)_75%)]"></div>
      <div class="pointer-events-none absolute top-1.5 left-1.5 h-2.5 w-2.5 border-t border-l border-[#c9963b]/60"></div>
      <div class="pointer-events-none absolute top-1.5 right-1.5 h-2.5 w-2.5 border-t border-r border-[#c9963b]/60"></div>
      <div class="pointer-events-none absolute bottom-1.5 left-1.5 h-2.5 w-2.5 border-b border-l border-[#c9963b]/60"></div>
      <div class="pointer-events-none absolute bottom-1.5 right-1.5 h-2.5 w-2.5 border-b border-r border-[#c9963b]/60"></div>

      <div data-artwork-media class="relative flex h-full w-full flex-col items-center justify-center p-3 pb-10">
        <div class="border border-[#2d2a24] bg-[#0d0d10]/85 p-2 shadow-lg">
          ${asset ? renderPlaceholderSvg(asset, svgSize) : ""}
        </div>
        ${
          spec
            ? `<span class="mt-2 font-mono text-[9px] uppercase tracking-[0.16em] text-[#6f685c]">${escapeHtml(spec.recommendedSize)} art slot</span>`
            : ""
        }
      </div>

      <div class="pointer-events-none absolute inset-x-0 bottom-0 border-t border-[#262420] bg-[#08080a]/92 px-2.5 py-1.5 text-center">
        <div class="truncate font-serif text-xs font-bold text-[#f3ecdd]">${escapeHtml(title)}</div>
        <div class="truncate font-mono text-[9px] uppercase tracking-[0.16em] text-[#c9963b]">${escapeHtml(subtitle)}</div>
      </div>
    </div>
  `;
}

export function hydrateArtworkSlots(root: HTMLElement): void {
  root.querySelectorAll<HTMLElement>("[data-artwork-frame]").forEach((frame) => {
    const id = frame.dataset.artworkFrame;
    const kind = frame.dataset.artworkKind as "race" | "class" | undefined;
    if (!id || !kind) {
      return;
    }
    const spec = getArtworkSpec(id, kind);
    if (!spec) {
      return;
    }
    void probeArtwork(spec.filePath).then((exists) => {
      if (!exists || !frame.isConnected || frame.dataset.artworkFrame !== id) {
        return;
      }
      const media = frame.querySelector<HTMLElement>("[data-artwork-media]");
      if (!media) {
        return;
      }
      media.className = "relative h-full w-full";
      media.innerHTML = `<img src="${spec.filePath}" alt="${escapeHtml(id)}" class="pixelated h-full w-full object-cover object-top" />`;
    });
  });
}
