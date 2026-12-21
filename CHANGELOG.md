# Changelog

All notable changes to **Eunioa** will be documented in this file.

## [Unreleased]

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
