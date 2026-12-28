# TrustLink — signed identities for a network of agentic websites

TrustLink is a submission for the **Cognizant Open Agentic Web Challenge**. It shows the missing trust layer between agent websites: a payroll site asks an audit site for a compliance review, but only after verifying the audit site's **signed identity** and after the visitor agrees on a consent card.

Everything runs in the visitor's browser on the visitor's own model key. The two sites are plain static files. There is no server, no database, no real money and no legal certification.

**Live demo:** [TrustLink Payroll](https://trustlink-payroll.surge.sh/) → [TrustLink Audit](https://trustlink-audit.surge.sh/) (both HTTPS, CORS enabled). Source: [JackBean2134/trustlink-agentic-web](https://github.com/JackBean2134/trustlink-agentic-web).

## What is in this repository

| Path | What it is |
| --- | --- |
| `payroll/` | **TrustLink Payroll** — the main site. Stages a demo payroll batch, submits it after confirmation, and verifies the audit peer's signed identity. |
| `audit/` | **TrustLink Audit** — the partner site. Publishes a signed identity, shares a read-only policy action through its action bridge, and issues demo audit reports. |
| `signatures/` | `payroll/signatures/agent-manifest.sig.json` and `audit/signatures/agent-manifest.sig.json`. Each signs the SHA-256 digest of that site's `agent-manifest.json` and `<network>.network.json` with EIP-191 (`personal_sign`). |
| `tools/verify-core.js` | Browser/Node verifier: SHA-256 + viem `verifyMessage`. Bundled to `payroll/vendor/trustlink-verify.js`. |
| `tools/sign-sites.mjs` | Re-signs both sites after a build or content change. Uses public Hardhat demo keys. |
| `tools/serve_trustlink.mjs` | Local static server with the same CORS rules as the official server, plus CORS for `/signatures/*` so the other site can read the signature file. |
| `tests/trustlink.test.mjs` | Node tests for payroll rules, audit rules, signature verification, tamper rejection, pinned signer and partner configuration. |

Both sites were built with the official Cognizant `agentic-web` skill and validated with its `build_network.mjs` and `conformance/check_site.mjs`.

## Architecture

```
                     ┌──────────────────────────────────────────────┐
   visitor's browser │  TrustLink Payroll                            │
   one BYOK key      │  (https://trustlink-payroll.surge.sh)        │
                     │  trustlink_payroll_assistant                 │
                     │    ├─ website_get_payroll_state  (read)       │
                     │    ├─ website_stage_batch        (write)      │
                     │    ├─ website_submit_payroll     (irreversible)│
                     │    └─ trustlink_auditor                       │
                     │          ├─ website_get_payroll_state        │
                     │          ├─ website_verify_peer_signature    │
                     │          └─ trustlink_audit  (partner)       │
                     └───────────────────┬──────────────────────────┘
                                         │ consent card → then fetch
                                         ▼
                     ┌──────────────────────────────────────────────┐
                     │  TrustLink Audit                             │
                     │  (https://trustlink-audit.surge.sh)          │
                     │  trustlink_audit_agent                        │
                     │    ├─ website_get_audit_policy  (read, shared)│
                     │    └─ website_issue_audit_report (demo write) │
                     │  signatures/agent-manifest.sig.json           │
                     │  signer 0x3C44…93BC  (pinned on Payroll)      │
                     └──────────────────────────────────────────────┘
```

### The flow

1. The visitor asks Payroll: *"Ask TrustLink Audit to review the demo payroll batch."*
2. Payroll's `trustlink_auditor` calls `website_verify_peer_signature`. The page fetches Audit's `signatures/agent-manifest.sig.json`, re-hashes `agent-manifest.json` and `trustlink_audit.network.json`, verifies both EIP-191 signatures with `viem`, and checks that the signer equals the address pinned in Payroll's code (`0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC`). If either file changed after signing, verification fails and the agent must not contact the peer.
3. The runtime shows a consent card naming **TrustLink Audit** and the first 140 characters of the request. Nothing is fetched from the partner before the visitor clicks **Allow**.
4. Audit's network runs in the visitor's browser on the visitor's key. Its bridge lets it call only `get_audit_policy` from the approved caller origin; it can also issue a demo audit report in its own page session.
5. The answer comes back with rule ids, a decision (`cleared_in_demo` or `needs_dual_approval`) and a demo report id.

### Signed identity format

`signatures/agent-manifest.sig.json` (`trustlink-signature/v1`):

```json
{
  "version": "trustlink-signature/v1",
  "site": "TrustLink Audit",
  "network": "trustlink_audit",
  "signer": "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC",
  "scheme": "EIP-191 personal_sign over a SHA-256 digest statement",
  "issuedAt": "…",
  "artifacts": [
    { "path": "agent-manifest.json", "sha256": "…", "signature": "0x…" },
    { "path": "trustlink_audit.network.json", "sha256": "…", "signature": "0x…" }
  ]
}
```

The signed message is:

```text
TrustLink signed site identity v1
artifact: <path>
sha256: <lowercase hex sha256 of the raw file bytes>
```

Pin the expected signer in the calling site's code. Signing both the manifest and the network file stops a swap of the peer's instructions or allowed peers. The keys in `tools/sign-sites.mjs` are well-known Hardhat test keys and are **demo only**.

## Live demo

Open **https://trustlink-payroll.surge.sh/**:

1. Click **Verify peer signature** — it fetches `https://trustlink-audit.surge.sh/signatures/agent-manifest.sig.json`, verifies both EIP-191 signatures and the pinned signer, and returns `verified: true`.
2. Expand **⚙ AI model settings**, paste a free Google AI Studio key, and select **Save and start**.
3. Ask *"Ask TrustLink Audit to review the demo payroll batch BATCH-0001 for 2 employees, total 780000 cents."* Approve the consent card when it names **TrustLink Audit**.
4. Open **https://trustlink-audit.surge.sh/** to use the audit site directly.

The live sites are hosted on Surge with `cors: *` and HTTPS forced. To redeploy from `trustlink/`:

```powershell
cd tools
npx surge ../payroll trustlink-payroll.surge.sh
npx surge ../audit trustlink-audit.surge.sh
npx surge trustlink-payroll.surge.sh config --cors '*'
npx surge trustlink-audit.surge.sh config --cors '*'
```

Surge does not upload dotfiles, so `/.well-known/*` discovery files return 404 there; the manifests, networks, action bridges and signature files are served normally. `payroll/_headers` and `audit/_headers` remain in the repository for hosts that support them (Netlify / Cloudflare Pages).

## Try it locally

Requirements: Node.js 22+.

From the repository root:

```powershell
# Site A — TrustLink Payroll
node tools/serve_trustlink.mjs payroll --port 8083 --open-as localhost

# Site B — TrustLink Audit (second terminal)
node tools/serve_trustlink.mjs audit --port 8084 --open-as localhost
```

Open `http://localhost:8083/` in Chrome. Click **Verify peer signature** — it should return `verified: true`. Then expand **⚙ AI model settings** and paste a free Google AI Studio key (or a key for the provider in `agent-manifest.json`; the runtime recommends Google AI Studio `models/gemini-3.8-flash`). Ask:

- *"Ask TrustLink Audit to review the demo payroll batch BATCH-0001 for 2 employees, total 780000 cents."*
- *"What does the audit policy say about dual approval?"*

Open `http://localhost:8084/` directly to see the audit site's manual report form and its own assistant.

> The official `serve_site.mjs` serves the public agent files with CORS but not `/signatures/*`; the bundled `serve_trustlink.mjs` is the same server plus a CORS rule for `/signatures/*`. Production `_headers` files do the same on Netlify / Cloudflare Pages.

### Rebuild, sign, test

```powershell
# Rebuild after editing a site's manifest or .hocon
node ../agentic-web/skills/agentify-website/scripts/build_network.mjs trustlink_payroll.hocon --manifest agent-manifest.json   # inside payroll/
node ../agentic-web/skills/agentify-website/scripts/build_network.mjs trustlink_audit.hocon --manifest agent-manifest.json     # inside audit/

# Re-sign both sites (run from repository root)
node tools/sign-sites.mjs

# Tests
node --test tests/*.test.mjs
```

The browser verifier bundle is rebuilt with:

```powershell
cd tools
npx esbuild verify-core.js --bundle --format=esm --minify --outfile=../payroll/vendor/trustlink-verify.js
```

## Verification

- `node --test tests/*.test.mjs` — **5/5 pass**: payroll batch rules, audit policy/report rules, signature verification, tamper/wrong-signer rejection, pinned peer/allowed_peers, and payroll's own signed artifacts.
- Official `conformance/check_site.mjs --scripted-only` on the live URLs — **Result: PASS** for both `https://trustlink-payroll.surge.sh/` and `https://trustlink-audit.surge.sh/` (published files, CORS, network, partner link, page flow, irreversible-action confirmation, key routing).
- Official `conformance/check_site.mjs http://localhost:8083/ --local-site` with a real Google AI Studio free key — **Result: PASS** in an earlier run, including the real-model P2 check with `models/gemini-3.8-flash`. Google AI Studio may return HTTP 503 under high demand; the page shows the provider error and the demo remains usable without the assistant.
- Official `check_partner.mjs http://localhost:8084/trustlink_audit --origin http://localhost:8083` — reported the audit network is callable by Payroll.
- Both sites pass `build_network.mjs --check` with no errors or warnings.

### Hosting note

Both `payroll/_headers` and `audit/_headers` send `Access-Control-Allow-Origin: *` on the public agent files **and** `/signatures/agent-manifest.sig.json`, and set the worker CSP on `/runtime/sandbox-worker.js`. The current live hosts use Surge's domain-level `cors: *` setting instead. Any static host can serve these folders; the two sites must stay on different origins so the consent card and per-origin key storage work as designed.

## Linked site

- **Live URLs:** Payroll `https://trustlink-payroll.surge.sh/` · Audit `https://trustlink-audit.surge.sh/` · Audit network URL `https://trustlink-audit.surge.sh/trustlink_audit`.
- **Where the link is configured:** `payroll/trustlink_payroll.hocon` (`tools`, `link_labels`), `payroll/agent-manifest.json` (`allowed_peers`), `payroll/script.js` (`peer.baseUrl`, `peer.homepage`), and `audit/bridge/bridge-actions.js` (`CALLERS`). Rebuild both sites and run `node tools/sign-sites.mjs` after changing them.
- **Consent card:** shows "TrustLink Audit" and the first 140 characters of the request. **Always allow** skips the card for that host until the page is reloaded.
- **What a request contains:** the batch id, employee count and total cents only. The assistant is told never to put names, emails, phone numbers or private data in a partner request; the runtime does not filter request text, so the visitor checks the card before allowing.
- **How the partner runs:** in the visitor's browser, on the visitor's key, with only the actions Audit's bridge shares with `https://trustlink-payroll.surge.sh` and `http://localhost:8083` (`get_audit_policy`, read-only). A partner call costs more than the card's token estimate.
- **What the visitor gets back:** the partner's audit decision and findings; no forms and no personal details.

## Safety and scope

- This is a demo. It never transfers money, never sends an on-chain transaction, never signs a real transaction and issues no legal, tax or accounting certification.
- Demo employees are fictional; every payroll and audit record lives in browser memory only.
- The visitor's API key is stored by the runtime in the browser and sent only to the selected model provider. No backend receives it.
- The EIP-191 keys in `tools/sign-sites.mjs` are public Hardhat test keys. Never send real assets to the demo addresses.