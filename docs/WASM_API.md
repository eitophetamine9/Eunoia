# Eunioa Rust WASM API Reference

The browser loads `public/wasm/eunioa_wasm.wasm` via `src/wasm/bridge.ts` (`loadWasmBridge`).

## C-ABI Exports (`crates/eunioa-wasm/src/lib.rs`)

| Export | Signature | Purpose |
| :--- | :--- | :--- |
| `memory` | `WebAssembly.Memory` | Shared linear memory buffer. |
| `alloc` | `(len: usize) -> *mut u8` | Allocates input buffer bytes for JSON commands. |
| `dealloc` | `unsafe (ptr: *mut u8, len: usize)` | Frees input buffer allocated by `alloc`. |
| `engine_info_ptr` / `engine_info_len` | `() -> *const u8 / usize` | UTF-8 JSON for `{ name, version, tileSize, assetCount }`. |
| `manifest_ptr` / `manifest_len` | `() -> *const u8 / usize` | Embedded `assets/manifest.json` UTF-8 string. |
| `dispatch_command` | `unsafe (ptr: *const u8, len: usize) -> i32` | Executes a JSON command and stores the response. Returns `0` on valid UTF-8 dispatch. |
| `last_response_ptr` / `last_response_len` | `() -> *const u8 / usize` | UTF-8 JSON `{ ok, data, error }` from the latest `dispatch_command`. |

## JSON Commands (`op`)

- `validateCredentials`: `{ op, username, password }` -> normalized clean username or error code.
- `hashPassword`: `{ op, username, password, salt }` -> 64-char hex salted SHA-256 hash.
- `verifyPassword`: `{ op, username, password, salt, expectedHash }` -> boolean (constant-time check).
- `computeBuildStats`: `{ op, raceId, classId, customClass }` -> deterministic `CharacterStats`.
- `validateCustomClass`: `{ op, spec }` -> validates 10-point budget (max 5 per stat) and skill pairing.
- `generateChunk`: `{ op, seed, startingBiome, cx, cy }` -> deterministic `16x16` `WorldChunk` with tiles, hazards, and POIs.
- `generateEnemy`: `{ op, seed, biomeId, difficulty, playerLevel, spawnIndex }` -> scaled biome enemy template.
- `rollDiceTrigger`: `{ op, request: { trigger, seed, modifier, dc } }` -> `DiceRollOutcome` (`d20`, `d12`, `d8`, `d6`).
- `getBossEncounter`: `{ op, biomeId, difficulty, playerLevel }` -> sovereign boss encounter spec (`Theodore`, `Reverie`, `Heathestium`, `Glukezy`).
- `computeVisibility`: `{ op, seed, startingBiome, originX, originY, radius }` -> 8-octant recursive shadowcasting visible tile coordinates `[x, y][]` where walls block tiles behind them.
- `findPath`: `{ op, seed, startingBiome, startX, startY, goalX, goalY, maxSteps }` -> bounded deterministic A* pathfinding waypoints `[x, y][]` routing cleanly around walls.
- `compressTiles`: `{ op, tiles }` -> compact RLE + IEEE CRC32 checksummed string (`e1:<crc32hex>:<runs>`) for `exploredTiles` persistence.
- `decompressTiles`: `{ op, payload }` -> verified `"x,y"[]` list or error (`checksum_mismatch` on tampering/corruption).
