export interface RaceProfile {
  assetId: string;
  name: string;
  epithet: string;
  summary: string;
  traits: string[];
  accentClass: string;
}

export const PLAYABLE_RACES: RaceProfile[] = [
  {
    assetId: "race_human",
    name: "Human",
    epithet: "Balanced & Adaptable",
    summary:
      "Steady wanderers who balance stamina, defense, and adaptability across every realm.",
    traits: ["Well-Rounded Stats", "Steady Stamina", "Adaptable Style"],
    accentClass: "border-slate-600/70 hover:border-slate-400/80"
  },
  {
    assetId: "race_elf",
    name: "Elf",
    epithet: "Grace & Keen Sight",
    summary:
      "Sharp-eyed scouts who spot foes from afar, weave past heavy blows, and strike with swift precision.",
    traits: ["Swift Footwork", "Far Sight", "Nimble Evasion"],
    accentClass: "border-emerald-700/70 hover:border-emerald-400/80"
  },
  {
    assetId: "race_dwarf",
    name: "Dwarf",
    epithet: "Endurance & Trap Ward",
    summary:
      "Steadfast delvers forged to weather molten cracks, cursed mist, and earth-shaking blows.",
    traits: ["High Health", "Heavy Defense", "Strong Trap Ward"],
    accentClass: "border-amber-700/70 hover:border-amber-400/80"
  },
  {
    assetId: "race_goblin",
    name: "Goblin",
    epithet: "Speed & Precision",
    summary:
      "Quick-witted opportunists who outsmart ruin traps, slip behind exposed foes for devastating strikes, and claim hidden relics.",
    traits: ["Rapid Repositioning", "Devastating Criticals", "Trap & Treasure Craft"],
    accentClass: "border-lime-700/70 hover:border-lime-400/80"
  }
];
