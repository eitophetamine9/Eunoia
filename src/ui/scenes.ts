export interface BiomeSceneInfo {
  biomeId: string;
  biomeName: string;
  bossId: string;
  bossName: string;
  raceLabel: string;
  doctrine: string;
  imageSrc: string;
  imageSrcSet: string;
  thumbSrc: string;
  alt: string;
}

export const BIOME_SCENES: BiomeSceneInfo[] = [
  {
    biomeId: "biome_ashen_citadel",
    biomeName: "Ashen Citadel",
    bossId: "boss_theodore",
    bossName: "Theodore the Dark Mage",
    raceLabel: "Human Sovereign",
    doctrine: "Spreading void zones, summoned cultists, and curses that drain your stamina.",
    imageSrc: "/assets/scenes/photo-f186551998-1280.jpg",
    imageSrcSet:
      "/assets/scenes/photo-f186551998-500.jpg 500w, /assets/scenes/photo-f186551998-960.jpg 960w, /assets/scenes/photo-f186551998-1280.jpg 1280w",
    thumbSrc: "/assets/scenes/photo-f186551998-500.jpg",
    alt: "Carved gothic stone vault ribs inside a dark citadel hall"
  },
  {
    biomeId: "biome_whispering_glade",
    biomeName: "Whispering Glade",
    bossId: "boss_reverie",
    bossName: "Reverie the Illusive Dark Elf",
    raceLabel: "Elf Sovereign",
    doctrine: "Sudden shadow leaps, breakable illusions, and swift strikes from behind.",
    imageSrc: "/assets/scenes/photo-f61769724-1280.jpg",
    imageSrcSet:
      "/assets/scenes/photo-f61769724-500.jpg 500w, /assets/scenes/photo-f61769724-960.jpg 960w, /assets/scenes/photo-f61769724-1280.jpg 1280w",
    thumbSrc: "/assets/scenes/photo-f61769724-500.jpg",
    alt: "Dense evergreen forest slope veiled in cold grey mountain mist"
  },
  {
    biomeId: "biome_sunken_forge",
    biomeName: "Sunken Forge",
    bossId: "boss_heathestium",
    bossName: "Heathestium the Corrupt Dwarven King",
    raceLabel: "Dwarf Sovereign",
    doctrine: "Earth-shaking slams, mid-fight armor shatters, and erupting lava cracks.",
    imageSrc: "/assets/scenes/photo-f19496608.jpg",
    imageSrcSet:
      "/assets/scenes/photo-f19496608-500.jpg 500w, /assets/scenes/photo-f19496608-960.jpg 960w, /assets/scenes/photo-f19496608.jpg 1280w",
    thumbSrc: "/assets/scenes/photo-f19496608-500.jpg",
    alt: "Glowing molten embers rising above a dark volcanic ridge at night"
  },
  {
    biomeId: "biome_fetid_mire",
    biomeName: "Fetid Mire",
    bossId: "boss_glukezy",
    bossName: "Glukezy the Ancient Goblin Shaman",
    raceLabel: "Goblin Sovereign",
    doctrine: "Breakable ritual totems, cursed ground pools, and chants that mend his wounds.",
    imageSrc: "/assets/scenes/photo-f120101408.jpg",
    imageSrcSet:
      "/assets/scenes/photo-f120101408-500.jpg 500w, /assets/scenes/photo-f120101408-960.jpg 960w, /assets/scenes/photo-f120101408.jpg 1280w",
    thumbSrc: "/assets/scenes/photo-f120101408-500.jpg",
    alt: "Low mist rolling across flat marshland toward a shrouded treeline"
  }
];

export function getBiomeScene(biomeId: string): BiomeSceneInfo {
  return BIOME_SCENES.find((s) => s.biomeId === biomeId) ?? BIOME_SCENES[0];
}

export function getBossScene(bossId: string): BiomeSceneInfo {
  return BIOME_SCENES.find((s) => s.bossId === bossId) ?? BIOME_SCENES[0];
}
