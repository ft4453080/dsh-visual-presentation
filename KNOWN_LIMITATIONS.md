# Known Limitations

> Documented, verified issues. No workarounds — no self-fixes.

---

## 1. Cold Persistence

**Status:** BLOCKED_BY_HARNESS

**Symptom:**
Warm reload and session re-entry work correctly. After a Harness cold restart,
custom `visual-view/block` events may not be restored. Cards rendered in a
previous session disappear.

**Cause:**
Harness custom session event support / `KNOWN_SESSION_EVENT_TYPES` limitation.
The `visual-view/block` event type is not in the Harness built-in event type
allowlist for cold restoration.

**Impact:**
- Demo / single-session: no impact
- Daily Use: **blocker** — users lose cards after restart
- Not fixable from the plugin side

---

## 2. DeepSeek Pro Tool Call Compatibility

**Status:** KNOWN HARNESS / PROVIDER COMPATIBILITY ISSUE

**Symptom:**
Some tool calls from `deepseek-v4-pro` are parsed by the harness with `name=?`
(empty tool name). The model's reasoning shows correct tool selection intent,
but the harness fails to extract the tool name from the response.

5 out of 6 E2E tool calls show this issue; the 6th call succeeds.

**Impact:**
- Does not block E2E verification (at least one call succeeds)
- Creates noise in logs and may confuse debugging
- Not fixable from the plugin side

---

## 3. DeepSeek Flash Presentation Tool Underuse

**Status:** MODEL BEHAVIOR LIMITATION

**Symptom:**
`deepseek-v4-flash` (and `deepseek-v3-flash`) prefer Markdown output and do not
actively call Presentation Tools. The `deepseek-v4-pro` model is required for
reliable Presentation Tool usage.

**Impact:**
- Limits available model choices for Presentation scenarios
- No router or fallback mechanism is planned — this is model behavior, not
  a routing problem

---

## 4. HTML View Security Scope

**Status:** LOCAL / SINGLE-USER ASSUMPTION

**Current protections:**
- Sandboxed `<iframe sandbox="">` — no scripts, no same-origin
- Strict CSP injected into every served page
- Path safety: UUID-based pageIds, no user-controlled file paths
- Size limit: 512 KB cap on HTML content

**Scope:**
These protections are designed for local loopback / single-user development
usage. The HTML route is **not** hardened for multi-user deployment with
hostile actors. No resource authorization, no per-user isolation, no
rate limiting.

**Suitable for:** local development, single-user Harness instances.
**Not suitable for:** multi-tenant deployments, public-facing instances.