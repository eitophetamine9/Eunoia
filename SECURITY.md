# Security Policy

## Local-Only Authentication Model
Eunioa stores account credentials exclusively in browser `localStorage` via the `AccountStore` interface (`src/auth/storage.ts`):
- **No email, phone, or recovery flow:** Accounts use Username + Password only. Lost credentials are permanently unrecoverable by design.
- **No plaintext passwords:** Every password is hashed in Rust WebAssembly (`crates/eunioa-core/src/auth.rs`) with a unique 16-byte per-account random salt and 4096 rounds of domain-separated SHA-256 (`eunioa:auth:v1`). Verification uses constant-time byte comparison.
- **Dev test account:** The local test account (`dev_warden`) passes through the exact same salted SHA-256 WASM pipeline and never writes plaintext credentials to storage.

## Client-Side Hardening
- **XSS prevention:** All dynamic strings interpolated into templates pass through the shared `escapeHtml` helper (`src/utils/sanitize.ts`).
- **Prototype-pollution protection:** `LocalStorageAccountStore` parses stored JSON through `safeParseJsonRecord`, which strips `__proto__`, `constructor`, and `prototype` keys and returns null-prototype maps while validating every account shape before hydration.
- **Content Security Policy:** `index.html` enforces a strict CSP restricting scripts to `'self'` and `'wasm-unsafe-eval'`.
- **Dependency hygiene:** Run `npm audit --audit-level=moderate` and `cargo clippy --workspace --all-targets -- -D warnings` before releases.
