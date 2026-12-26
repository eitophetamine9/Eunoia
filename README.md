# Eunioa

[![Rust](https://img.shields.io/badge/Rust-000000?style=for-the-badge&logo=rust&logoColor=white)](https://www.rust-lang.org/)
[![WebAssembly](https://img.shields.io/badge/WebAssembly-654FF0?style=for-the-badge&logo=webassembly&logoColor=white)](https://webassembly.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)

> *Where strategy is iron and chance is reserved for prophecy.*

**Eunioa** is a D&D-inspired, slower-paced **real-time open-exploration** roguelike web application built with **Rust (WebAssembly)** and **Tailwind CSS**.

## Core Pillars
- **Real-Time Open Exploration:** Deliberate movement, positioning, stamina management, cooldowns, and aggro control across four interconnected biomes (not turn-based, not bullet-hell).
- **Deterministic Core + Targeted Randomness:** Standard movement, strikes, defense, and resource checks are deterministic. Randomness is reserved for procedural biome layouts, enemy generation/scaling, world events, and five high-impact D&D dice triggers (`d20`, `d12`, `d8`, `d6`).
- **No-Email Local Accounts & 5 Campaign Slots:** Username + Password only (salted SHA-256 WASM hash, zero recovery flow), up to **5 simultaneous active campaigns** per account, read-only **Run History**, and per-account milestone tracking.
- **Playable Races (4) & Classes:** Human, Elf, Dwarf, Goblin; 4 starter classes (Warden, Ranger, Arcanist, Shadowblade) plus a milestone-locked **Custom Class Builder** (with per-account Dev Toggle in Settings).
- **Boss Pantheon (4):** Theodore the Dark Mage (*Human*), Reverie the Illusive Dark Elf (*Elf*), Heathestium the Corrupt Dwarven King (*Dwarf*), Glukezy the Ancient Goblin Shaman (*Goblin*).
- **Game Feel, Audio & Accessibility:** Canvas floating combat text, camera shake, ambient biome particles, synthesized Web Audio SFX with mute toggle, `Cinzel`/`Inter`/`JetBrains Mono` typography, `focus-visible` navigation, `aria-live` announcements, and `prefers-reduced-motion` support.
- **Decoupled Asset Manifest:** All visuals route through `assets/manifest.json` with SVG placeholders that automatically swap to `.png` sprite sheets when dropped into `assets/`.

## Quick Local Testing (Pre-Seeded Dev Account)
Start the dev server (`npm run dev`), open `http://localhost:5173/`, and click **Sign in as dev account** (or sign in manually):

- **Username:** `dev_warden`
- **Password:** `EunioaDev#2026`
- **Included State:** Custom Class Builder unlocked, 1 archived Run History victory, and **3/5 active campaigns**:
  1. **Citadel Vanguard** — Human Warden Lv 3 positioned beside the East Boss Sanctum Gate (`(37, 7)`) with bound companion *Oathbound Knight*.
  2. **Glade Shadow** — Elf Shadowblade Lv 2 at the Whispering Glade origin clearing (`(7, 7)`) near shrines, relic cache, wandering companion, and enemies.
  3. **Forge Custom Oath** — Dwarf Custom Class (*Ironbound*) Lv 4 in the Sunken Forge.

## Repository Structure
- `crates/eunioa-core` — Pure Rust engine: asset manifest, salted SHA-256 auth, race/class deterministic stats, custom class validation, 5-slot campaigns, seeded world chunks, combat/dice triggers, 4 sovereign bosses, and unit tests.
- `crates/eunioa-wasm` — `wasm32-unknown-unknown` WebAssembly `cdylib` and JSON command bridge (see [docs/WASM_API.md](docs/WASM_API.md)).
- `assets/manifest.json` — Centralized sprite, tileset, UI icon, and D&D dice manifest.
- `assets/scenes/` — Free-to-use Wikimedia Commons stand-in setting photographs (with attribution in `assets/scenes/credits.json`) ready to swap with final painted key art.
- `src/app/` — Typed `AppScreen` state machine and unit tests.
- `src/auth/` — No-email `AccountStore` (`LocalStorageAccountStore`), `AuthService`, pre-seeded dev account bootstrap, and tests.
- `src/audio/` — Zero-dependency procedural Web Audio SFX engine with persistent mute state.
- `src/campaign/` — Multi-campaign slot manager, roster rules, custom class builder logic, per-campaign auto-save, and tests.
- `src/utils/` — Centralized XSS escaping and prototype-pollution-safe JSON parsing.
- `src/world/` — Real-time open-world, combat, companion AI, 4 boss arenas, visual FX, and tests.
- `src/ui/` — Landing page, Campaign Select Hub, New Campaign Forge, Open-World Canvas (desktop + mobile virtual joystick), and Run Summary screen.
- `SECURITY.md` — Security architecture and OWASP hardening summary.

## Development

### Prerequisites
- Rust toolchain with `wasm32-unknown-unknown` target (`rustup target add wasm32-unknown-unknown`)
- Node.js 20+ and npm

### Commands
```bash
npm install
npm test
npm run dev
npm run build
```

## Build Roadmap
- [x] **S1 — Repo, Gitignore & Local Guide:** Cargo/WASM workspace, Vite + Tailwind CSS v4 shell, `.gitignore`, `assets/manifest.json`, local-only `pixel_art_guide.md`.
- [x] **S2 — Landing Page & No-Email Auth:** Responsive landing page, Username + Password only auth with permanent-unrecoverability warning, salted Rust WASM hashing, `localStorage` account store, and unit tests.
- [x] **S3 — Campaign Slots, Roster & Milestones:** 5-slot Campaign Select Hub (Resume/Create/Abandon/Delete + read-only Run History), 4 races, 4 starter classes, milestone-locked Custom Class Builder, and per-account Dev Toggle in Settings.
- [x] **S4 — Open World, Controls & Placeholders:** Real-time open-exploration canvas/camera, Rust WASM seeded procedural biome chunks & POIs, perception-scaled fog-of-war + minimap, desktop `WASD`/`Space`/`E` + mobile virtual joystick & collapsible log drawer, manifest placeholder sprites, and per-campaign auto-save.
- [x] **S5 — Real-Time Combat & Dice Triggers:** Deterministic stamina/cooldown combat loop, biome-scaled enemy aggro/telegraph AI, EXP leveling, bound companion AI, and all 5 targeted D&D dice triggers (`True Crit d12`, `Companion Contract d20`, `Fate Breach d20+d6`, `Relic Awakening / Cursed Bargain d8`, `Last Stand d20`) with visual die feedback.
- [x] **S6 — Bosses & Run Loop:** Multi-phase boss arenas & AI for all 4 sovereigns (Theodore, Reverie, Heathestium, Glukezy), Sanctum compass, Run Summary screen (archives completed/fallen runs to read-only Run History, updates milestones, and frees active campaign slots), and seeded RNG + boss unit tests.
- [x] **Skills Suite Polish (#13, PR #14):** Security audit & CSP hardening, typed `AppScreen` state machine, zero-warning `cargo clippy`, UI/UX Pro Max typography & accessibility, procedural Web Audio SFX, canvas FX (floating text, camera shake, biome particles), HUD DOM diffing, and pre-seeded `dev_warden` test account.
- [x] **Dark-Fantasy Indie RPG UI Overhaul (#15–#18):** Full visual overhaul across Landing Page, Campaign Select Hub, Campaign Forge / Custom Class Builder, Open-World HUD / Boss Bar / Fate Decree, and Run Summary using a unified obsidian, iron, tarnished brass, and parchment system with free-to-use stand-in biome backdrops (`assets/scenes/`, centralized in `src/ui/scenes.ts`).
- [x] **Traveler's Field Guide & Plain-Language Polish (#19, PR #20):** Interactive 4-chapter **How to Play** guide on the Landing Page and in-app modal (`H`/`?` in-world) plus clear, jargon-free dark-fantasy copy across all screens.
- [x] **Undertale-Style RPG Dialogue & World Inspection Box (#21, PR #22):** Portrait + typewriter + voice-blip interactive dialogue box with branching choices for every NPC, bound companion, landmark, hazard, boss gate, and ambient world inspection, plus unit tests.
- [x] **Roadmap Phase R4 — Rust WASM Engine Upgrades (#27, PR #28):** 8-octant Rust recursive shadowcasting LOS, bounded Rust A* pathfinding, and RLE + IEEE CRC32 save-state compression wired over WebAssembly (`docs/WASM_API.md`).
- [x] **Roadmap Phase R1 — Visual & Interactive In-Game Tutorial (#29, PR #30):** Tactical SVG chapter diagrams, interactive D&D dice test-roll sandbox, and live 5-step guided in-world tutorial quest with pulsing canvas beacons and Settings replay.
- [x] **Roadmap Phase R2 — Smooth Screen Transitions & Dynamic UI (#31, PR #32):** View Transitions API + ink-dissolve fallback across all views, dark-fantasy Biome Entry Banners, delayed ghost-damage HP bars, dice tumble entrance, and low-HP vignette.
- [x] **Roadmap Phase R3 — Mobile-First Ergonomics & Offline PWA (#33, PR #34):** Floating dynamic left-thumb joystick, `>= 44px` touch targets, `100dvh` safe-area HUD, swipeable Chronicle drawer, haptic pulses, and installable offline PWA (`manifest.webmanifest` + `sw.js`).
