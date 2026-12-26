# Changelog

All notable changes to **Eunioa** will be documented in this file.

## [Unreleased]

### Added — Subtle Post-Login Transitions, Animated Hero Stat Bars & Artwork Showcase (#36, PR #37)
- Refactored `src/ui/campaignHub.ts` so post-login tab switches (`Campaigns`, `Forge new`, `Run history`, `Milestones & settings`) smoothly glide `#hub-main` (`190ms` fade + lift) while keeping the header stationary.
- Upgraded Hero Sheet and Landing Page stat bars (`src/ui/campaignCreator.ts`, `src/ui/landing.ts`) to persist DOM nodes in place, smoothly animating bar fill widths (`320ms`), tweening numbers, and showing brief `+N`/`-N` delta badges whenever Race, Class, or Custom Class points change.
- Added framed Race (`4:5`) & Class (`1:1`) custom artwork showcase slots (`src/ui/artwork.ts`) automatically loading dropped-in `.png` files from `assets/portraits/races/*.png` and `assets/portraits/classes/*.png` (documented in local-only `pixel_art_guide.md` Section 15).

### Added — Roadmap Phase R3: Mobile-First Ergonomics & Installable Offline PWA (#33, PR #34)
- Added installable offline PWA support (`public/manifest.webmanifest`, `public/icon.svg`, `public/sw.js`) registered in production builds with strict CSP (`worker-src 'self'; manifest-src 'self'`).
- Updated `index.html` with `viewport-fit=cover` (removing `user-scalable=no` for accessibility) and added safe-area inset helpers (`src/styles/main.css`) with `100dvh` world viewport sizing.
- Upgraded `src/ui/worldExplorer.ts` with a floating dynamic left-thumb joystick, `>= 44px` (`min-h-11`) touch targets, right-edge swipe-to-open Chronicle drawer, and reduced-motion-safe haptic feedback (`navigator.vibrate`).

### Added — Roadmap Phase R2: Smooth Screen Transitions & Dynamic UI (#31, PR #32)
- Added View Transitions API screen switcher (`src/ui/transitions.ts`) with an obsidian ink-dissolve fallback (`src/styles/main.css`) across Landing, Campaign Archive, Open-World Explorer, and Run Summary (`prefers-reduced-motion` aware).
- Added dark-fantasy Biome Entry Banners (*"WHISPERING GLADE — Domain of Reverie"*), delayed ghost-damage drain bars on both Player HP and Boss HP, animated dice tumble entrance on Fate triggers, and a pulsing low-HP crimson edge vignette in `src/ui/worldExplorer.ts`.

### Added — Roadmap Phase R1: Visual & Interactive In-Game Tutorial (#29, PR #30)
- Added custom tactical SVG visual diagrams (Shadowcast LOS, Aggro/Telegraph/Flank, Landmark Legend) and an interactive `d20`/`d12`/`d8`/`d6` Test Roll sandbox inside `src/ui/tutorial.ts`.
- Built a 5-step in-game **Guided Tutorial Quest** (`src/world/tutorialQuest.ts`, tested in `src/world/tutorialQuest.test.ts`) with live objective HUD strip, pulsing diegetic canvas target beacons, one-click skip, `+35 EXP` completion bonus, and a Replay button in Milestones & Settings (`src/ui/campaignHub.ts`).

### Added — Roadmap Phase R4: Rust WebAssembly Engine Upgrades (#27, PR #28)
- Implemented 8-octant recursive shadowcasting Line-of-Sight in Rust (`crates/eunioa-core/src/visibility.rs`) so stone walls genuinely block vision behind them; cached per tile in `WorldSimulation`.
- Implemented bounded deterministic A* pathfinding in Rust (`crates/eunioa-core/src/pathfinding.rs`) wired into throttled enemy steering so foes navigate cleanly around walls and corridors.
- Implemented RLE + IEEE CRC32 integrity save-state codec in Rust (`crates/eunioa-core/src/codec.rs`) for compact, tamper-checked `exploredTiles` persistence.
- Exposed `computeVisibility`, `findPath`, `compressTiles`, and `decompressTiles` via `crates/eunioa-wasm`, `src/wasm/bridge.ts`, and `docs/WASM_API.md` (24 Rust tests passing, zero clippy warnings).

### Changed — Tactical RPG Terms Restored & Main Screen Copy Simplified (#24, PR #25)
- Restored standard tactical RPG terminology (`Aggro`, `AoE`, `Crit Setup`, `Hazard Resistance`, `True Crit`, `Telegraphs`, `Kiting`, `HP`/`ST`, `ATK / AR / CRIT`, `Seed #`, `Companions`) across roster, character creator, HUD, dialogue, and tutorial.
- Simplified convoluted/archaic headings and CTAs on the main landing screen (`src/ui/landing.ts`) into direct, clear wording (`Start playing`, `Open exploration, tactical combat`, `The four bosses`, `Playable races`, `Sign in or create an account`).

### Added — Undertale-Style Interactive RPG Dialogue & World Inspection Box (#21, PR #22)
- Added pure RPG dialogue & world interaction script engine (`src/world/dialogue.ts`, tested in `src/world/dialogue.test.ts`) covering wandering companions (NPCs), sworn companions traveling beside you, all 6 landmarks (Campfire, Shrine of Vitality, Shrine of Fate, Relic Chest, Cursed Altar, Boss Sanctum Gate), nearby hazards (with Twist of Fate disarm choice), ambient realm inspection, and Boss Awakening proclamations.
- Built double-bordered Undertale-style **RPG Dialogue Box** (`src/ui/dialogueBox.ts`) integrated into `src/ui/worldExplorer.ts` with framed manifest portraits, `* ` narrative bullets, character-by-character typewriter reveal (`prefers-reduced-motion` aware), keyboard/pointer choice cursor (`◆`), and automatic world pause while reading.
- Added 9 distinct synthesized per-speaker Web Audio voice blips (`playVoiceBlip` in `src/audio/sfx.ts`) obeying mute state.

### Added — Interactive How to Play Field Guide & Plain-Language Polish (#19, PR #20)
- Added reusable 4-chapter **Traveler's Field Guide** (`src/ui/tutorial.ts`) explaining exploration, measured stamina combat, skill-driven rules vs. the five rare D&D dice moments, sworn allies, realm rulers, and campaign slots.
- Embedded the Field Guide on the Landing Page (`#how-to-play`) and wired an accessible **How to Play / Guide** modal into the Campaign Archive and Open-World Explorer (`Guide [H]` / `?`, pausing simulation cleanly while open).
- Replaced technical and RPG jargon across Landing, Campaign Archive, New Journey Forge, Open-World HUD, Run Summary, and roster descriptions with clear, elegant dark-fantasy phrasing.

### Changed — Full App Dark-Fantasy Indie RPG Overhaul (#17, PR #18)
- Centralized free-to-use biome stand-in scene registry (`src/ui/scenes.ts`) shared across Landing, Campaign Select Hub, Campaign Forge, Milestones, and Run Summary so future final artwork swaps in one place.
- Overhauled **Campaign Select Hub**, **Run History**, and **Milestones & Settings** (`src/ui/campaignHub.ts`) into an iron-and-parchment Campaign Archive featuring a gothic vault header banner, 5-pip active slot indicator, underlined ledger tabs, biome scene thumbnails on active campaign ledgers, sharp crimson/brass HP/ST bars, and Hall of Calamities tracker.
- Overhauled **Campaign Forge & Custom Class Builder** (`src/ui/campaignCreator.ts`) with visual `assets/scenes/` biome pickers, sharp iron Lineage/Calling plaques, engraved 10-point attribute allocator, and a sticky 8-stat parchment-and-brass deterministic preview sheet.
- Overhauled **Open-World Explorer HUD** (`src/ui/worldExplorer.ts`) and **Run Summary** (`src/ui/runSummary.ts`) with obsidian/brass HUD meters, a dramatic Sovereign Boss Health Bar, Fate Decree dice banner, iron combat action bar, Expedition Chronicle drawer, and a full-bleed final-biome Victory / Death's Door Run Summary screen.

### Changed — Dark-Fantasy Indie RPG Landing Page Redesign (#15, PR #16)
- Replaced generic SaaS card layout in `src/ui/landing.ts` with a dark-fantasy indie RPG design inspired by *Hollow Knight*, *Darkest Dungeon*, and *Stoneshard*: full-bleed atmospheric hero (`100svh`) with drifting ash canvas, live Rust WASM procedural biome preview canvas, 4-Calamity editorial stand-in photo mosaic, interactive 8-stat Lineage Ledger, and dedicated iron-and-brass **Archive Gate** auth ledger.
- Added 4 visually vetted free-to-use Wikimedia Commons stand-in scenes in `assets/scenes/` (`credits.json`) and updated `vite.config.ts` with `.jpg`/`.jpeg` MIME serving and `.taste-skill` watcher exclusion.

### Added — Starred Skills Integration & Dev Account (#13, PR #14)
- **Security & Hardening (`security_audit`, `frontend-security-coder`):** Centralized `escapeHtml` and prototype-pollution-safe `safeParseJsonRecord` in `src/utils/sanitize.ts`, hardened `LocalStorageAccountStore`, added CSP meta header in `index.html`, and documented the security model in `SECURITY.md`.
- **Pre-Seeded Dev Account:** Added WASM-hashed `dev_warden` (`EunioaDev#2026`) bootstrap (`src/auth/devAccount.ts`) with 3 ready-to-play campaigns, unlocked Custom Class Builder, 1 archived run, and one-click Landing Page sign-in.
- **Architecture & Rust Quality (`pstack`, `rust-pro`):** Extracted typed `AppScreen` state machine (`src/app/stateMachine.ts`), resolved all `cargo clippy --workspace --all-targets -- -D warnings` lints, and added `docs/WASM_API.md`.
- **Game Feel, Audio, UI/UX Pro Max & Accessibility (`ui-ux-pro-max`, `canvas-design`, `enhance_ui`, `accessibility-compliance`, `application-performance`):** Added floating combat numbers, reduced-motion-safe camera shake, ambient biome particles (`src/world/fx.ts`), procedural Web Audio SFX with mute toggle (`src/audio/sfx.ts`), `Cinzel`/`Inter`/`JetBrains Mono` typography, `focus-visible` & `aria-live` accessibility upgrades, unslopped copy, and diff-cached HUD DOM updates.
- **Verification:** `npm test` (clippy + 19 Rust + 21 TypeScript tests across 9 suites), `npm audit` (0 vulnerabilities), formal PR code review pass.

### Added — S6: Bosses & Run Loop (#11, PR #12)
- Added Rust boss pantheon and seeded RNG module (`crates/eunioa-core/src/bosses.rs`) with `GetBossEncounter` exposed via `crates/eunioa-wasm` for all 4 sovereigns (`Theodore the Dark Mage`, `Reverie the Illusive Dark Elf`, `Heathestium the Corrupt Dwarven King`, `Glukezy the Ancient Goblin Shaman`).
- Implemented sealed boss arenas, Phase 1/Phase 2 transitions, sovereign abilities (void AoE/summons/curses, shadow-step/decoys, shockwaves/armor-break/molten eruptions, destroyable totems/hex zones/frenzy chants), and a HUD Sanctum compass in `src/world/engine.ts` and `src/ui/worldExplorer.ts`.
- Built the **Run Summary Screen** (`src/ui/runSummary.ts`) handling victory and Death's Door defeat, archiving runs into read-only **Run History**, permanently unlocking the Custom Class milestone on completion, and freeing the active campaign slot.
- Cleaned up unreachable S3 staging code in `src/ui/campaignHub.ts` and expanded unit tests (`npm test`: 19 Rust + 15 TypeScript tests passing).

### Added — S5: Real-Time Combat & Dice Triggers (#9, PR #10)
- Added Rust combat and dice trigger engine (`crates/eunioa-core/src/combat.rs`) with deterministic damage/armor/guard math, difficulty + player-level enemy scaling, and seeded D&D dice resolvers for `True Crit (d12)`, `Companion Contract (d20)`, `Fate Breach (d20+d6)`, `Relic Awakening / Cursed Bargain (d8)`, and `Last Stand (d20)` exposed via `crates/eunioa-wasm`.
- Integrated cooldown- and stamina-governed real-time combat (`Basic Strike`, `Primary Skill`, `Tactical Skill`, `Dash/Guard`, `Fate Override`), enemy aggro/telegraphs, EXP leveling, and persistent companion combat AI into `src/world/engine.ts`.
- Upgraded `src/ui/worldExplorer.ts` with enemy aggro/telegraph/exposed rendering, wandering/bound companion tokens, click-to-strike + mobile combat controls, and the live **D&D Dice Roll Banner** wired to manifest die assets.
- Expanded unit tests (`npm test`: 17 Rust + 12 TypeScript tests passing).

### Added — S4: Open World, Controls & Placeholders (#7, PR #8)
- Added seeded Rust procedural biome chunk generator (`crates/eunioa-core/src/world.rs`) and WASM `generateChunk` command spanning all 4 interconnected biomes (Ashen Citadel, Whispering Glade, Sunken Forge, Fetid Mire) with passable corridors, hazards, shrines, campfires, relic caches, and Boss Sanctum Gates.
- Implemented real-time open-world simulation (`src/world/engine.ts`) with deliberate movement speed, wall-sliding collision, deterministic stamina Dash/Guard, hazard resistance mitigation, perception-scaled Fog-of-War, POI interactions, and isolated per-campaign auto-save (`CampaignManager.saveCampaignProgress`).
- Built the responsive open-world viewport (`src/ui/worldExplorer.ts`) with manifest-driven placeholder tokens (auto-swapping to dropped-in `.png` sprites), minimap, desktop `WASD`/`Space`/`E`/`1-2` controls, mobile virtual joystick + thumb-friendly action bar, and collapsible exploration/combat log drawer.
- Expanded unit tests (`npm test`: 14 Rust + 9 TypeScript tests passing).

### Added — S3: Campaign Slots, Roster & Milestones (#5, PR #6)
- Added Rust roster and campaign domain modules (`crates/eunioa-core/src/roster.rs`, `campaign.rs`) with deterministic race/class stat calculation, 10-point Custom Class validation, milestone unlock evaluation, and strict 5-active-campaign enforcement exposed via `crates/eunioa-wasm`.
- Implemented `CampaignManager` and roster definitions (`src/campaign/`) managing up to 5 active campaign slots per account with Resume, Create New (disabled at 5/5), Abandon-to-Run-History, Delete, and per-account Dev Unlock toggle persistence.
- Built the responsive **Campaign Select Hub**, **New Campaign Forge** (seed, biome, difficulty, 4 races, 4 starter classes, live deterministic stat preview, and Custom Class Builder), read-only **Run History**, and **Milestones & Settings** UI (`src/ui/campaignHub.ts`, `src/ui/campaignCreator.ts`).
- Added linked tech stack badges to `README.md` and expanded unit test coverage (`npm test`: 11 Rust + 7 TypeScript tests passing).

### Added — S2: Landing Page & No-Email Auth (#3, PR #4)
- Added salted SHA-256 credential hashing (4096 iterated rounds, constant-time verification) and account domain models in `crates/eunioa-core/src/auth.rs`, exposed via `dispatch_command` in `crates/eunioa-wasm`.
- Implemented `AccountStore` interface (`LocalStorageAccountStore`) and `AuthService` (`src/auth/`) enforcing Username + Password only with no email/phone/recovery flow and mandatory unrecoverable-credentials acknowledgment.
- Built the mobile-responsive **Eunioa** landing page (`src/ui/landing.ts`, `src/ui/races.ts`) introducing the 4 playable races, 4 Calamity Bosses, D&D dice triggers, and Sign In / Create Account portal, plus the authenticated session shell (`src/ui/signedInShell.ts`).
- Added Rust and Node unit tests (`npm test`: 6 Rust + 4 TypeScript tests passing).

### Added — S1: Repo, Gitignore & Local Guide (#1, PR #2)
- Initialized Cargo workspace with `crates/eunioa-core` (pure Rust core + unit tests) and `crates/eunioa-wasm` (`wasm32-unknown-unknown` `cdylib` bridge).
- Configured Vite, TypeScript, and Tailwind CSS v4 frontend shell with `scripts/build-wasm.mjs` and `/assets` static serving/bundling.
- Created centralized `assets/manifest.json` defining 54 decoupled assets across all 4 races, 4 starter classes + Custom Class, 4 bosses, 8 enemies, 4 companions, 4 biomes + Fog of War, 5 hazards, 6 shrines/POIs, 12 UI icons, and 4 D&D dice (`d20`, `d12`, `d8`, `d6`) with SVG placeholder rendering.
- Configured `.gitignore` to exclude local-only `pixel_art_guide.md`, build artifacts, and dependencies.
