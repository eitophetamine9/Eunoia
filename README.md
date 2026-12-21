# Eunioa

> *Where strategy is iron and chance is reserved for prophecy.*

**Eunioa** is a D&D-inspired, slower-paced **real-time open-exploration** roguelike web application built with **Rust (WebAssembly)** and **Tailwind CSS**.

## Core Pillars
- **Real-Time Open Exploration:** Deliberate movement, positioning, stamina management, cooldowns, and aggro control across interconnected biomes (not turn-based, not bullet-hell).
- **Deterministic Core + Targeted Randomness:** Standard movement, strikes, defense, and resource checks are deterministic. Randomness is reserved for procedural biome layouts, enemy generation/scaling, world events, and high-impact D&D dice triggers (`d20`, `d12`, `d8`, `d6`).
- **Playable Races (4):** Human, Elf, Dwarf, Goblin.
- **Boss Pantheon (4):** Theodore the Dark Mage (*Human*), Reverie the Illusive Dark Elf (*Elf*), Heathestium the Corrupt Dwarven King (*Dwarf*), Glukezy the Ancient Goblin Shaman (*Goblin*).
- **Decoupled Asset Manifest:** All visuals route through `assets/manifest.json` with crisp SVG placeholders that automatically swap to `.png` sprite sheets when added.

## Repository Structure
- `crates/eunioa-core` — Pure Rust game engine, asset manifest schema, salted SHA-256 auth core, and unit tests.
- `crates/eunioa-wasm` — `wasm32-unknown-unknown` WebAssembly `cdylib` and JSON command bridge.
- `assets/manifest.json` — Centralized sprite, tileset, UI icon, and D&D dice manifest.
- `src/auth/` — No-email `AccountStore` interface (`LocalStorageAccountStore`), `AuthService`, and Node unit tests.
- `src/ui/` — Responsive landing page, race showcase, and authenticated session shell.
- `scripts/build-wasm.mjs` — Compiles `eunioa-wasm` to `public/wasm/eunioa_wasm.wasm`.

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
- [ ] **S3 — Campaign Slots, Roster & Milestones**
- [ ] **S4 — Open World, Controls & Placeholders**
- [ ] **S5 — Real-Time Combat & Dice Triggers**
- [ ] **S6 — Bosses & Run Loop**
