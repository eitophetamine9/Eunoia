import type { VoiceTone } from "../audio/sfx.ts";
import { getBiomeName } from "../campaign/roster.ts";
import type { HazardPlacement } from "../wasm/bridge.ts";
import {
  CHUNK_SIZE,
  type ActiveBossState,
  type ActiveCompanionRuntime,
  type NearbyPoi,
  type WanderingCompanionEntity,
  type WorldSimulation,
  worldToChunk
} from "./engine.ts";

export type DialogueActionKind =
  | "close"
  | "interact_poi"
  | "fate_override"
  | "branch_lore"
  | "branch_tip";

export interface DialogueChoice {
  id: string;
  label: string;
  hint?: string;
  action: DialogueActionKind;
  followUpPages?: DialoguePage[];
}

export interface DialoguePage {
  speaker: string;
  role: string;
  assetId: string | null;
  voice: VoiceTone;
  text: string;
  choices?: DialogueChoice[];
}

export interface DialogueScript {
  id: string;
  pages: DialoguePage[];
}

export interface NearbyHazard {
  hazard: HazardPlacement;
  worldX: number;
  worldY: number;
  distance: number;
}

export type InteractionTarget =
  | { kind: "wandering_companion"; companion: WanderingCompanionEntity }
  | { kind: "poi"; nearby: NearbyPoi }
  | { kind: "hazard"; nearby: NearbyHazard }
  | { kind: "bound_companion"; companion: ActiveCompanionRuntime }
  | { kind: "ambient"; biomeId: string };

interface BossLoreEntry {
  bossId: string;
  name: string;
  title: string;
  omen: string;
  weakness: string;
  awakening: string;
}

const BOSS_LORE: Record<string, BossLoreEntry> = {
  biome_ashen_citadel: {
    bossId: "boss_theodore",
    name: "Theodore the Dark Mage",
    title: "Sovereign of the Ashen Citadel",
    omen: "Cold purple sparks crawl along the iron gate. Beyond the threshold, Theodore weaves rings of hollow fire that drink a traveler's breath.",
    weakness: "Step clear of his glowing spell rings to save your stamina, and cut down his summoned Ash Cultist swiftly in Phase 2.",
    awakening: "Another lantern wanders into my ash. Let us see how long your breath lasts before the void claims it."
  },
  biome_whispering_glade: {
    bossId: "boss_reverie",
    name: "Reverie the Illusive Dark Elf",
    title: "Sovereign of the Whispering Glade",
    omen: "Silver mist curls around the mossy arch, and a faint laugh drifts from two directions at once. Reverie hunts those who rush blindly.",
    weakness: "Brace with Dash & Guard when she blinks behind you, and shatter her thin shadow illusions quickly so they cannot corner you.",
    awakening: "You hear footsteps behind you—yet look ahead. Which shadow holds the blade, wanderer?"
  },
  biome_sunken_forge: {
    bossId: "boss_heathestium",
    name: "Heathestium the Corrupt Dwarven King",
    title: "Sovereign of the Sunken Forge",
    omen: "The basalt archway trembles like an anvil struck from below. Heathestium waits amid rivers of slag, crowned in cracked bronze.",
    weakness: "Wait out his heavy shockwave slam before closing in. At half health his armor shatters—press your advantage while he is Exposed.",
    awakening: "Kneel before the furnace crown! Iron breaks, stone splits, and so shall your oath."
  },
  biome_fetid_mire: {
    bossId: "boss_glukezy",
    name: "Glukezy the Ancient Goblin Shaman",
    title: "Sovereign of the Fetid Mire",
    omen: "Bone chimes clatter above the sunken gate as green smoke rises from the marsh. Glukezy chants beside ancient carved totems.",
    weakness: "Destroy his Ritual Totems the moment they appear—leaving a totem standing lets Glukezy mend his wounds every time he casts.",
    awakening: "Hee-hee! Fresh footsteps on wet boards! My totems have been hungry for a new song!"
  }
};

interface CompanionDialogueProfile {
  voice: VoiceTone;
  role: string;
  greeting: string;
  realmNote: string;
  oathPrompt: string;
  boundLines: Record<string, string>;
}

const COMPANION_PROFILES: Record<string, CompanionDialogueProfile> = {
  companion_oathbound_knight: {
    voice: "knight",
    role: "Wandering Shieldbearer",
    greeting: "My visor is dented, yet my shield still holds. Few travelers keep their footing in these halls—do you seek a steady flank?",
    realmNote: "Watch the flagstones ahead. Theodore's cultists favor narrow corridors where their curses pin down careless walkers.",
    oathPrompt: "Swear an oath with me and I will march at your shoulder until this journey ends.",
    boundLines: {
      biome_ashen_citadel: "Keep your stamina steady in the Citadel. Let me draw the cultists' eyes while you circle behind them.",
      biome_whispering_glade: "My armor is loud in these woods, yet my shield still turns an elven ambush.",
      biome_sunken_forge: "Heat rises through my boots! Stay clear of the glowing cracks when the King raises his hammer.",
      biome_fetid_mire: "This bog smells of old hexes. Point me at the shaman's totems and I will splinter them."
    }
  },
  companion_moon_hound: {
    voice: "beast",
    role: "Silver-Eyed Hound",
    greeting: "A lean silver hound watches you from the mist, ears pricked forward. It lowers its head in a quiet, measured bow—waiting for a steady hand.",
    realmNote: "The hound sniffs the air toward the outer woods and lets out a low rumble. Hidden snares and veiled hunters linger beyond the clearing.",
    oathPrompt: "Offer a piece of travel fare and a spoken oath to bind the Moon Hound to your trail.",
    boundLines: {
      biome_ashen_citadel: "The Moon Hound pads silently across the ash, growling softly whenever a dark sigil glimmers nearby.",
      biome_whispering_glade: "Here beneath the pines, the Moon Hound moves like wind—its silver eyes catching every shifting shadow.",
      biome_sunken_forge: "The hound shakes glowing cinders from its coat, staying close to your heel along the stone path.",
      biome_fetid_mire: "With a sharp bark, the Moon Hound warns you away from bubbling green pools along the boardwalk."
    }
  },
  companion_runesmith_apprentice: {
    voice: "smith",
    role: "Runesmith Apprentice",
    greeting: "Careful where you step—my tongs are still hot! I've been hammering wards against the Forge's tremors. Care to trade steel for company?",
    realmNote: "King Heathestium's plate looks unbreakable at first glance, yet old stress lines run right down his breastplate. Push him hard enough and it cracks.",
    oathPrompt: "Say the word and I'll pack my hammer. Two blades break armor faster than one.",
    boundLines: {
      biome_ashen_citadel: "Strange mortar in this citadel—more ash than granite. Still, a good hammer rings true anywhere.",
      biome_whispering_glade: "Too many roots, not enough anvils! Keep an eye on the treeline while I watch your back.",
      biome_sunken_forge: "Ah, the old forges still roar. Remember: strike when Heathestium's armor breaks!",
      biome_fetid_mire: "Rust is the true enemy in this swamp. Let's keep moving before my tongs turn green."
    }
  },
  companion_bog_wisp: {
    voice: "wisp",
    role: "Lantern Spirit",
    greeting: "A pale lantern flame bobs gently at eye level, humming like struck glass. Soft chimes form words in your mind: 'Lost? Or hunting the old shaman?'",
    realmNote: "The wisp drifts in a slow circle, illuminating faint runes in the mud. 'His totems drink the swamp's breath—break them first.'",
    oathPrompt: "Extend your lantern to share its spark and invite the Bog Wisp to guide your steps.",
    boundLines: {
      biome_ashen_citadel: "The Bog Wisp flickers brightly against the Citadel gloom, casting warm gold over your shoulder.",
      biome_whispering_glade: "Tiny sparks dance from the wisp as it weaves between the misty trunks beside you.",
      biome_sunken_forge: "The wisp darts playfully over the embers, chiming a soft rhythm to keep your pace steady.",
      biome_fetid_mire: "Home waters! The Bog Wisp glows with lively green-gold fire, lighting safe planks through the mire."
    }
  }
};

interface HazardLoreEntry {
  title: string;
  description: string;
}

const HAZARD_LORE: Record<string, HazardLoreEntry> = {
  hazard_void_sigil: {
    title: "Void Sigil",
    description: "A pulsing glyph etched into the stone. Stepping across it saps your vigor unless a Twist of Fate unravels the runes."
  },
  hazard_briar_snare: {
    title: "Shadow Briar Snare",
    description: "Barbed dark vines coiled tight beneath the moss. A careful step—or a Twist of Fate—can clear the tangle safely."
  },
  hazard_molten_fissure: {
    title: "Molten Fissure",
    description: "A jagged seam venting white-hot slag. Dwarven Hazard Resistance softens the burn, or you can attempt a Fate Breach to seal the vent."
  },
  hazard_hex_miasma: {
    title: "Hex Miasma",
    description: "Thick emerald vapor curling over rotted planks. Breathing it stings the lungs until the hex is broken."
  },
  hazard_spike_trap: {
    title: "Ruin Spike Trap",
    description: "Rusted iron pressure plates hidden in the masonry. You can skirt around them or press Fate to jam the mechanism."
  }
};

const CAMPFIRE_TIPS: string[] = [
  "Pause a moment between blows—your Stamina bar refills fastest when you are not swinging or dashing.",
  "Slip behind an enemy or break their poise with your Primary Skill to mark them Exposed, priming your Crit Setup for a d12 True Crit.",
  "You may bind up to two companions per campaign. Speak with wanderers you meet in the wilds to offer a Companion Contract.",
  "Press F near hazards or visit a Shrine of Fate to attempt a Fate Breach (d20 + d6) and clear every hazard in the clearing.",
  "Follow the golden Sanctum compass at the top of the screen whenever you are ready to face a Realm Ruler."
];

export function findNearestActiveHazard(
  sim: WorldSimulation,
  maxDistance = 2.05
): NearbyHazard | null {
  const center = worldToChunk(Math.floor(sim.playerX), Math.floor(sim.playerY));
  let best: NearbyHazard | null = null;

  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      const chunk = sim.getChunk(center.cx + dx, center.cy + dy);
      for (const hazard of chunk.hazards) {
        if (sim.suppressedHazards.has(hazard.id)) {
          continue;
        }
        const worldX = chunk.cx * CHUNK_SIZE + hazard.localX + 0.5;
        const worldY = chunk.cy * CHUNK_SIZE + hazard.localY + 0.5;
        const distance = Math.hypot(worldX - sim.playerX, worldY - sim.playerY);
        if (distance <= maxDistance && (!best || distance < best.distance)) {
          best = { hazard, worldX, worldY, distance };
        }
      }
    }
  }
  return best;
}

export function findNearestBoundCompanion(
  sim: WorldSimulation,
  maxDistance = 2.2
): ActiveCompanionRuntime | null {
  let best: ActiveCompanionRuntime | null = null;
  let bestDist = maxDistance;
  for (const comp of sim.activeCompanions) {
    const dist = Math.hypot(comp.x - sim.playerX, comp.y - sim.playerY);
    if (dist <= bestDist) {
      bestDist = dist;
      best = comp;
    }
  }
  return best;
}

export function detectInteractionTarget(sim: WorldSimulation): InteractionTarget {
  const wandering = sim.findNearestWanderingCompanion(2.15);
  if (wandering) {
    return { kind: "wandering_companion", companion: wandering };
  }

  const poi = sim.findNearestPoi(1.95);
  if (poi) {
    return { kind: "poi", nearby: poi };
  }

  const hazard = findNearestActiveHazard(sim, 2.05);
  if (hazard) {
    return { kind: "hazard", nearby: hazard };
  }

  const bound = findNearestBoundCompanion(sim, 2.2);
  if (bound) {
    return { kind: "bound_companion", companion: bound };
  }

  return { kind: "ambient", biomeId: sim.currentBiome };
}

export function formatInteractionPrompt(target: InteractionTarget): {
  banner: string;
  buttonLabel: string;
} {
  switch (target.kind) {
    case "wandering_companion":
      return {
        banner: `[E] Speak with ${target.companion.name}`,
        buttonLabel: "Speak [E]"
      };
    case "poi":
      return {
        banner: `[E] ${target.nearby.poi.label}${target.nearby.visited ? " (Already Claimed)" : ""}`,
        buttonLabel: target.nearby.poi.kind === "campfire" ? "Rest [E]" : "Examine [E]"
      };
    case "hazard": {
      const lore = HAZARD_LORE[target.nearby.hazard.assetId];
      return {
        banner: `[E] Inspect ${lore?.title ?? "Hazard"}`,
        buttonLabel: "Inspect [E]"
      };
    }
    case "bound_companion":
      return {
        banner: `[E] Talk to ${target.companion.record.name}`,
        buttonLabel: "Talk [E]"
      };
    case "ambient":
    default:
      return {
        banner: "",
        buttonLabel: "Inspect [E]"
      };
  }
}

export function buildInteractionDialogue(
  sim: WorldSimulation,
  target: InteractionTarget
): DialogueScript {
  if (target.kind === "wandering_companion") {
    const comp = target.companion;
    const profile =
      COMPANION_PROFILES[comp.companionId] ?? COMPANION_PROFILES.companion_oathbound_knight;
    const partyFull = sim.slot.companions.length >= 2;

    return {
      id: `npc_${comp.id}`,
      pages: [
        {
          speaker: comp.name,
          role: profile.role,
          assetId: comp.companionId,
          voice: profile.voice,
          text: profile.greeting
        },
        {
          speaker: comp.name,
          role: profile.role,
          assetId: comp.companionId,
          voice: profile.voice,
          text: partyFull
            ? "You already travel with two sworn allies. Even so, it is good to share a quiet breath along the road."
            : profile.oathPrompt,
          choices: partyFull
            ? [
                {
                  id: "ask_realm",
                  label: "Ask about this realm",
                  action: "branch_lore",
                  followUpPages: [
                    {
                      speaker: comp.name,
                      role: profile.role,
                      assetId: comp.companionId,
                      voice: profile.voice,
                      text: profile.realmNote
                    }
                  ]
                },
                { id: "leave", label: "Farewell for now", action: "close" }
              ]
            : [
                {
                  id: "offer_oath",
                  label: "Offer Companion Contract",
                  hint: "Roll d20",
                  action: "interact_poi"
                },
                {
                  id: "ask_realm",
                  label: "Ask about this realm",
                  action: "branch_lore",
                  followUpPages: [
                    {
                      speaker: comp.name,
                      role: profile.role,
                      assetId: comp.companionId,
                      voice: profile.voice,
                      text: profile.realmNote
                    }
                  ]
                },
                { id: "leave", label: "Step away", action: "close" }
              ]
        }
      ]
    };
  }

  if (target.kind === "bound_companion") {
    const comp = target.companion;
    const profile =
      COMPANION_PROFILES[comp.record.companionId] ?? COMPANION_PROFILES.companion_oathbound_knight;
    const line =
      profile.boundLines[sim.currentBiome] ??
      "Stay sharp—our blades are stronger together than apart.";
    const bossLore = BOSS_LORE[sim.currentBiome] ?? BOSS_LORE.biome_ashen_citadel;

    return {
      id: `bound_${comp.record.companionId}`,
      pages: [
        {
          speaker: comp.record.name,
          role: "Sworn Companion",
          assetId: comp.record.companionId,
          voice: profile.voice,
          text: line,
          choices: [
            {
              id: "boss_advice",
              label: `Ask about ${bossLore.name.split(" ")[0]}`,
              action: "branch_lore",
              followUpPages: [
                {
                  speaker: comp.record.name,
                  role: "Sworn Companion",
                  assetId: comp.record.companionId,
                  voice: profile.voice,
                  text: bossLore.weakness
                }
              ]
            },
            { id: "move_on", label: "Keep moving", action: "close" }
          ]
        }
      ]
    };
  }

  if (target.kind === "hazard") {
    const lore = HAZARD_LORE[target.nearby.hazard.assetId] ?? {
      title: "Dangerous Ground",
      description: "An ominous trap hums beneath your boots."
    };

    return {
      id: `hazard_${target.nearby.hazard.id}`,
      pages: [
        {
          speaker: lore.title,
          role: "World Hazard",
          assetId: target.nearby.hazard.assetId,
          voice: "narrator",
          text: lore.description,
          choices: [
            {
              id: "disarm_hazard",
              label: "Attempt Fate Breach to disarm",
              hint: "Roll d20 + d6",
              action: "fate_override"
            },
            { id: "leave_hazard", label: "Step carefully around it", action: "close" }
          ]
        }
      ]
    };
  }

  if (target.kind === "poi") {
    const { poi, visited, worldX, worldY } = target.nearby;

    if (poi.kind === "campfire") {
      const tipIdx =
        Math.abs(Math.floor(sim.playerX + sim.playerY) + sim.slot.level) % CAMPFIRE_TIPS.length;
      return {
        id: `poi_${poi.id}`,
        pages: [
          {
            speaker: "Wayfarer Campfire",
            role: "Safe Hearth",
            assetId: poi.assetId,
            voice: "ember",
            text: "Warm amber sparks drift skyward. Sitting beside these embers mends all wounds, refills your stamina, renews your Last Stand, and saves your journey.",
            choices: [
              {
                id: "rest_save",
                label: "Rest & save progress",
                hint: "Full restore",
                action: "interact_poi"
              },
              {
                id: "listen_embers",
                label: "Listen to the embers",
                hint: "Traveler tip",
                action: "branch_tip",
                followUpPages: [
                  {
                    speaker: "Wayfarer Campfire",
                    role: "Whisper in the Ash",
                    assetId: poi.assetId,
                    voice: "ember",
                    text: CAMPFIRE_TIPS[tipIdx]
                  }
                ]
              },
              { id: "leave_fire", label: "Return to the road", action: "close" }
            ]
          }
        ]
      };
    }

    if (poi.kind === "boss_gate") {
      const { cx, cy } = worldToChunk(Math.floor(worldX), Math.floor(worldY));
      const chunk = sim.getChunk(cx, cy);
      const bossLore = BOSS_LORE[chunk.biomeId] ?? BOSS_LORE.biome_ashen_citadel;
      const alreadyDefeated = sim.slot.bossesDefeated.includes(bossLore.bossId);

      if (alreadyDefeated) {
        return {
          id: `poi_${poi.id}_cleared`,
          pages: [
            {
              speaker: "Silent Sanctum Gate",
              role: getBiomeName(chunk.biomeId),
              assetId: poi.assetId,
              voice: "narrator",
              text: `The seal lies broken and still. ${bossLore.name} has already fallen by your hand in this journey.`
            }
          ]
        };
      }

      return {
        id: `poi_${poi.id}`,
        pages: [
          {
            speaker: "Boss Sanctum Gate",
            role: bossLore.title,
            assetId: bossLore.bossId,
            voice: "boss",
            text: bossLore.omen,
            choices: [
              {
                id: "break_seal",
                label: `Break the seal & face ${bossLore.name.split(" ")[0]}`,
                hint: "Boss battle",
                action: "interact_poi"
              },
              {
                id: "study_weakness",
                label: "Study the carved warning",
                hint: "Tactical hint",
                action: "branch_lore",
                followUpPages: [
                  {
                    speaker: "Sanctum Inscription",
                    role: "Old Warning",
                    assetId: poi.assetId,
                    voice: "shrine",
                    text: bossLore.weakness
                  }
                ]
              },
              { id: "step_back", label: "Prepare a little longer", action: "close" }
            ]
          }
        ]
      };
    }

    if (visited) {
      return {
        id: `poi_${poi.id}_spent`,
        pages: [
          {
            speaker: poi.label,
            role: "Quiet Landmark",
            assetId: poi.assetId,
            voice: "narrator",
            text: `Its ancient light has already answered your call. Only faint warmth lingers on the stone.`
          }
        ]
      };
    }

    if (poi.kind === "shrine_vitality") {
      return {
        id: `poi_${poi.id}`,
        pages: [
          {
            speaker: "Shrine of Vitality",
            role: "Ancient Basin",
            assetId: poi.assetId,
            voice: "shrine",
            text: "Clear spring water brims within a carved stone chalice, untouched by the surrounding gloom.",
            choices: [
              {
                id: "drink_shrine",
                label: "Drink from the basin",
                hint: "+40 Health",
                action: "interact_poi"
              },
              {
                id: "read_verse",
                label: "Read the carved verse",
                action: "branch_lore",
                followUpPages: [
                  {
                    speaker: "Shrine of Vitality",
                    role: "Carved Verse",
                    assetId: poi.assetId,
                    voice: "shrine",
                    text: "'For those who walk unhurried through ash and thorn, may your breath outlast the dark.'"
                  }
                ]
              },
              { id: "leave_shrine", label: "Save it for later", action: "close" }
            ]
          }
        ]
      };
    }

    if (poi.kind === "shrine_fate") {
      return {
        id: `poi_${poi.id}`,
        pages: [
          {
            speaker: "Shrine of Fate",
            role: "Omen Monolith",
            assetId: poi.assetId,
            voice: "shrine",
            text: "A tall obsidian spire hums with gilded rings. Touching its dial invites fortune to sweep this clearing clean of traps—or strike back if fate turns cold.",
            choices: [
              {
                id: "challenge_fate",
                label: "Turn the dial of Fate",
                hint: "Roll d20 + d6",
                action: "interact_poi"
              },
              {
                id: "read_omen",
                label: "Inspect the gilded rings",
                action: "branch_lore",
                followUpPages: [
                  {
                    speaker: "Shrine of Fate",
                    role: "Prophecy",
                    assetId: poi.assetId,
                    voice: "shrine",
                    text: "Your Hazard Resistance strengthens this roll. A triumph disarms every hazard in the clearing and grants EXP."
                  }
                ]
              },
              { id: "leave_fate", label: "Leave the dial still", action: "close" }
            ]
          }
        ]
      };
    }

    if (poi.kind === "relic_chest") {
      return {
        id: `poi_${poi.id}`,
        pages: [
          {
            speaker: "Ancient Relic Chest",
            role: "Forgotten Cache",
            assetId: poi.assetId,
            voice: "ember",
            text: "An ironbound coffer rests half-buried in dust, sealed with a faint brass rune. Opening it awakens a lasting blessing for your journey.",
            choices: [
              {
                id: "open_relic",
                label: "Break the rune & awaken the relic",
                hint: "Roll d8",
                action: "interact_poi"
              },
              { id: "leave_relic", label: "Leave it closed for now", action: "close" }
            ]
          }
        ]
      };
    }

    if (poi.kind === "cursed_altar") {
      return {
        id: `poi_${poi.id}`,
        pages: [
          {
            speaker: "Cursed Altar",
            role: "Whispering Stone",
            assetId: poi.assetId,
            voice: "altar",
            text: "A low whisper curls from the dark basin: 'Spill a measure of your vitality, traveler, and I shall sharpen your blade beyond mortal edge.'",
            choices: [
              {
                id: "accept_bargain",
                label: "Accept the dark bargain",
                hint: "Roll d8 · Risk Health for Power",
                action: "interact_poi"
              },
              { id: "refuse_bargain", label: "Refuse the whisper", action: "close" }
            ]
          }
        ]
      };
    }
  }

  const biomeName = getBiomeName(sim.currentBiome);
  const compass = sim.nearestBossGateSummary();
  const compassSentence =
    compass.distance > 0
      ? `To the ${compass.dir}, roughly ${compass.distance} paces off, a sealed Sanctum Gate hums through the fog.`
      : "Every sealed Sanctum nearby has fallen quiet.";
  const biomeFlavor: Record<string, string> = {
    biome_ashen_citadel: `Fine grey ash drifts over the flagstones of the ${biomeName}.`,
    biome_whispering_glade: `Cold silver mist weaves between the ancient pines of the ${biomeName}.`,
    biome_sunken_forge: `Distant bellows sigh beneath the scorched basalt of the ${biomeName}.`,
    biome_fetid_mire: `Lantern light shimmers across the wet boardwalks of the ${biomeName}.`
  };

  return {
    id: `ambient_${sim.currentBiome}`,
    pages: [
      {
        speaker: biomeName,
        role: "Surroundings",
        assetId: sim.slot.raceId,
        voice: "narrator",
        text: `${biomeFlavor[sim.currentBiome] ?? `You pause to take in the ${biomeName}.`} ${compassSentence}`
      }
    ]
  };
}

export function buildBossAwakeningDialogue(boss: ActiveBossState): DialogueScript {
  const entry =
    Object.values(BOSS_LORE).find((b) => b.bossId === boss.spec.bossId) ??
    BOSS_LORE.biome_ashen_citadel;
  return {
    id: `boss_intro_${boss.spec.bossId}`,
    pages: [
      {
        speaker: boss.spec.name,
        role: entry.title,
        assetId: boss.spec.bossId,
        voice: "boss",
        text: entry.awakening
      }
    ]
  };
}

export function buildActionOutcomeDialogue(
  speaker: string,
  role: string,
  assetId: string | null,
  voice: VoiceTone,
  text: string
): DialogueScript {
  return {
    id: `outcome_${Date.now()}`,
    pages: [
      {
        speaker,
        role,
        assetId,
        voice,
        text
      }
    ]
  };
}
