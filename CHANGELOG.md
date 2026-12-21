# Changelog

All notable changes to **Eunioa** will be documented in this file.

## [Unreleased]

### Added — S1: Repo, Gitignore & Local Guide (#1, PR #2)
- Initialized Cargo workspace with `crates/eunioa-core` (pure Rust core + unit tests) and `crates/eunioa-wasm` (`wasm32-unknown-unknown` `cdylib` bridge).
- Configured Vite, TypeScript, and Tailwind CSS v4 frontend shell with `scripts/build-wasm.mjs` and `/assets` static serving/bundling.
- Created centralized `assets/manifest.json` defining 54 decoupled assets across all 4 races, 4 starter classes + Custom Class, 4 bosses, 8 enemies, 4 companions, 4 biomes + Fog of War, 5 hazards, 6 shrines/POIs, 12 UI icons, and 4 D&D dice (`d20`, `d12`, `d8`, `d6`) with SVG placeholder rendering.
- Configured `.gitignore` to exclude local-only `pixel_art_guide.md`, build artifacts, and dependencies.
