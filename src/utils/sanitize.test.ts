import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { escapeHtml, safeParseJsonRecord } from "./sanitize.ts";

describe("Security sanitization and safe JSON parsing", () => {
  it("escapes HTML and attribute injection characters", () => {
    const payload = `<script>alert("xss" & '1')</script>`;
    assert.equal(
      escapeHtml(payload),
      "&lt;script&gt;alert(&quot;xss&quot; &amp; &#39;1&#39;)&lt;/script&gt;"
    );
  });

  it("strips prototype pollution keys and rejects invalid roots", () => {
    const malicious = `{"__proto__":{"polluted":true},"constructor":{"bad":1},"safe":{"ok":true}}`;
    const parsed = safeParseJsonRecord(malicious);
    assert.equal(Object.getPrototypeOf(parsed), null);
    assert.equal(Object.prototype.hasOwnProperty.call(parsed, "__proto__"), false);
    assert.equal(Object.prototype.hasOwnProperty.call(parsed, "constructor"), false);
    assert.equal((parsed.safe as Record<string, unknown>).ok, true);
    assert.equal(({} as Record<string, unknown>).polluted, undefined);

    assert.deepEqual(Object.keys(safeParseJsonRecord("[1,2,3]")), []);
    assert.deepEqual(Object.keys(safeParseJsonRecord("not-json")), []);
  });
});
