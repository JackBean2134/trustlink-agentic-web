# TrustLink — Devpost submission pack

Deadline: **January 11, 2027 at 8:00 am PST / January 12, 2027 at 00:00 Beijing time (UTC+8)**.

Challenge: **Cognizant Open Agentic Web Challenge** (\$10,000 total prize pool).

Status: **Submitted to Cognizant Open Agentic Web Challenge on 2026-12-28.** Public project page: https://devpost.com/software/trustlink-yg5x4u. Demo video (public YouTube): https://youtu.be/2k1VXrrNaQM. The submission remains editable on Devpost until the deadline.



***

## Devpost fields

### Project name

TrustLink

### Tagline

Signed identities and a consent-gated handoff between two open agentic websites.

### Built with

`html` · `css` · `javascript` · `esm` · `open-agentic-web-spec` · `eip-191` · `viem` · `sha-256` · `google-ai-studio` · `surge`

### Inspiration

I started from a personal frustration: every browser wallet I use asks for its own password, and every new agent website asks me to trust its identity separately. On the open agentic web, a website can expose an agent that calls another website, but the calling page has to decide whether the partner is really the site it claims to be. A domain name alone does not let the page check whether the partner's manifest and network description were changed after publication.

TrustLink explores a small, browser-native answer: give each agentic website a signed identity, pin the expected signer in the calling site, and verify the signature in the visitor's browser before any cross-site call happens.

### What it does

TrustLink is a two-site open agentic network:



* **TrustLink Payroll** (`https://trustlink-payroll.surge.sh/`) exposes a payroll assistant and an auditor agent. The page can stage and submit a simulated payroll batch, and it can call a read-only audit action on a partner website.

* **TrustLink Audit** (`https://trustlink-audit.surge.sh/`) exposes a compliance agent with a published demo audit policy and a demo report generator.

* The Payroll page pins the Audit site's signer address (`0x3C44…93BC`). Clicking **Verify peer signature** downloads the Audit site's signed identity file, re-hashes its `agent-manifest.json` and network file, verifies both EIP-191 signatures in the browser, and checks that the signer matches the pinned address. Changing one byte in either file makes verification fail.

* In the agent flow, the payroll auditor is instructed to verify the peer signature first, and only then ask the partner for its audit policy using the batch id, employee count and total. Cross-site calls are restricted to the partner's single read-only action and require the visitor's confirmation card.

* Everything is simulated. There is no server, database, wallet, real money, tax filing or legal certification. The visitor supplies their own Google AI Studio key, which stays in that browser origin.

### How we built it

The project uses the official Open Agentic Web starter repository and its `agentify-website` workflow.



1. **Site A — Payroll.** Created `payroll/agent-manifest.json`, `payroll/trustlink_payroll.hocon`, and the generated `trustlink_payroll.network.json`. It declares `get_payroll_state`, `stage_batch`, `submit_payroll` and `verify_peer_signature` website actions, plus a payroll assistant and an auditor agent.

2. **Site B — Audit.** Created `audit/agent-manifest.json`, `audit/trustlink_audit.hocon` and `trustlink_audit.network.json`. Its bridge shares only the read-only `get_audit_policy` action with the approved Payroll origin. The page implements policy `TLA-POL-2026-12` (completeness, a >1,000,000-cent four-eyes flag, and a visible demo boundary) and issues demo report ids such as `AUD-0001`.

3. **Partner link.** Payroll lists `https://trustlink-audit.surge.sh/trustlink_audit` as an allowed partner and includes the audit tool in the auditor agent. Audit's bridge allow-lists the Payroll origin.

4. **Signed identity layer.** `tools/sign-sites.mjs` hashes each site's manifest and network file with SHA-256, signs a digest statement with EIP-191 `personal_sign`, and writes `signatures/agent-manifest.sig.json` (`trustlink-signature/v1`). The browser-side verifier is packaged from `viem` with esbuild and runs entirely client-side. Payroll pins Audit's signer; the tests also check that a tampered file or a different signer is rejected.

5. **Hosting.** Both sites are static builds deployed on Surge with HTTPS and CORS enabled. The repository also contains `_headers` files for hosts that support header files.

6. **Tests and conformance.** The repository has five Node tests, the official network build check passes for both sites, and the official conformance checker passes in scripted mode against both live URLs.

### Signed identity flow



```
TrustLink Payroll (payroll origin)
  |
  | 1. fetch https://trustlink-audit.surge.sh/signatures/agent-manifest.sig.json
  | 2. fetch agent-manifest.json + trustlink_audit.network.json
  | 3. SHA-256 each file, rebuild the digest statement
  | 4. EIP-191 recoverMessageAddress in the visitor's browser
  | 5. require recovered signer == pinned 0x3C44…93BC
  v
TrustLink Audit (audit origin)
  | 6. consent card names the partner and the read-only action
  v
get_audit_policy({ batchId, employeeCount, totalCents })
```

### Challenges we ran into



* **Making the trust claim checkable, not decorative.** A signature file is only useful if the page re-hashes the exact delivered bytes and rejects tampering. We had to sign both the manifest and the generated network description, and keep the signed bytes stable across checkouts (`.gitattributes` marks signature files as binary-style `-text` so line endings cannot change the hash).

* **Cross-origin static hosting.** The local starter server serves the public agent files with CORS but not the extra `signatures/` path. We added a local serving wrapper and domain-level CORS on the live host so the verifier can fetch the signed identity file from a different origin.

* **Partner allow-listing.** The audit bridge had to allow the Payroll origin, and the network builder wanted the partner rules and tool label to match the official template. We iterated until the build produced no warnings.

* **Model availability during testing.** Google AI Studio's free `models/gemini-3.8-flash` returned HTTP 503/high-demand responses during some test runs. The earlier full local conformance run passed with a real key; the scripted conformance runs pass consistently on the live sites, and the page shows provider errors without breaking the manual controls.

* **Keeping scope honest.** It is easy to make a payroll demo look like a real payment product. We added explicit demo boundaries on every page, in the audit policy and in the output JSON.

### Accomplishments we're proud of



* A working two-origin agentic network where a real cross-site read action is available only to the allow-listed partner.

* A browser-only signed identity check with a pinned signer, visible JSON output, and tests for tamper/wrong-signer rejection.

* An irreversible-action confirmation flow in the assistant layer: the visitor sees the partner and action before a cross-site call or payroll submission is confirmed.

* A clean, no-build static deployment: both sites load in a current browser without a backend or database.

* Honest demo boundaries and reproducible test instructions.

### What we learned



* Open agentic websites can carry meaningful trust signals without a centralized account system, as long as the caller knows which signer it expects and checks the exact bytes it received.

* Consent and trust are different layers: a signature tells the caller who signed the partner description; a consent card tells the visitor what is about to happen.

* Static hosting plus browser-side cryptography makes a demo easy for judges to inspect, but key management and CORS policies are where most of the engineering effort goes.

### What's next



* Replace the public demo keys with per-site key management and publish a small key directory that sites can pin out of band.

* Add revocation/rotation metadata and a visible "signature expired or rotated" state.

* Generalize the verifier into a reusable snippet other open agentic sites can drop into their pages.

* Add a third peer (for example, a read-only treasury or compliance registry) to show that verification scales beyond a pair.



***

## Testing instructions for judges



1. Open [https://trustlink-payroll.surge.sh/](https://trustlink-payroll.surge.sh/).

2. Scroll to **Signed identity layer** and click **Verify peer signature**. The output should contain `"ok": true`, `"verified": true`, `"signerMatches": true` and `"signatureValid": true` for both artifacts.

3. Optionally edit a copy of the Audit manifest locally and re-run the verifier against the modified copy; the hash/signature checks fail as expected. The unit test `Artifact 3 rejects a tampered or wrong-signer bundle` covers this.

4. To try the assistant, open **⚙ AI model settings**, paste a Google AI Studio API key (free tier), and select **Save and start**. The key is stored only in that browser origin. If the provider is rate-limited, the manual payroll controls and the signature verifier still work.

5. Ask: *"Ask TrustLink Audit to review the demo payroll batch BATCH-0001 for 2 employees, total 780000 cents."* Approve the consent card when it names **TrustLink Audit**.

6. Open [https://trustlink-audit.surge.sh/](https://trustlink-audit.surge.sh/) to inspect the demo audit policy and generate a demo report (sample values are pre-filled: `BATCH-0001`, `2` employees, `780000` cents).

Source and test commands are in the repository README: [https://github.com/JackBean2134/trustlink-agentic-web](https://github.com/JackBean2134/trustlink-agentic-web).

### Demo key disclosure

The signatures are produced with the publicly known Hardhat demo accounts so the flow can be reproduced without any secret. Payroll's signer is `0x70997970C51812dc3A010C7d01b50e0d17dc79C8`; Audit's signer is `0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC`. These keys are for a demo and must not be used for real value.



***

## Demo video (rendered — final file `TrustLink-demo.mp4`)

Final video: **`TrustLink-demo.mp4`**, 1920x1080, 24 fps, **1:56 (116.4 s)**, H.264 + AAC, 10.7 MB. Published publicly on YouTube on 2026-12-28: **https://youtu.be/2k1VXrrNaQM**. Thumbnail: `youtube-thumbnail.png`. Subtitles: `TrustLink-demo.srt`. Upload text and tags are in `YOUTUBE_UPLOAD.md`.

The narration was recorded by the entrant as five MP3 segments (`voice-01.mp3` … `voice-05.mp3`), concatenated with short gaps, long pauses trimmed, tempo-adjusted 1.5x (pitch preserved) to fit under two minutes, loudness-normalized to about -16 LUFS (`voiceover-final.wav` / `.m4a`), and muxed with live-site screenshots and an explanatory flow diagram. The video shows the live sites, real signature verification output and the demo audit policy/report; the flow diagram is labelled as a diagram.

The original script follows; the actual recording matches it with minor wording variations.

Rules: under two minutes, shows the project running in a web browser, and **must include the entrant explaining the project (not AI-generated)**. Upload publicly to YouTube and paste the link into Devpost.

**0:00–0:15 — Open Payroll home**

> Hi, this is TrustLink. I built two connected open agentic websites: a payroll console and an audit site. This page runs entirely in the browser, on the visitor's own AI key, and the data is simulated.

**0:15–0:40 — Show signed identity verification**

> When one agentic website calls another, how does it know the partner is genuine? Each site publishes a signed identity. On Payroll, I click "Verify peer signature". It fetches the Audit site's signature file from a different origin, re-hashes its manifest and network description, and verifies both signatures here in my browser. The signer must match this pinned address. If a single byte changed, the check would fail.

**0:40–1:15 — Show assistant and consent**

> Now I connect a free Google AI Studio key in AI model settings. I ask the assistant to have TrustLink Audit review demo batch BATCH-0001, two employees, 780,000 cents. Before it calls the other website, I get a consent card that names the partner and the action. The auditor is instructed to verify the partner's signature first, then ask for its audit policy. The Audit bridge only shares that read-only policy action with this Payroll origin.

**1:15–1:40 — Switch to Audit**

> Here is TrustLink Audit. It publishes its demo policy: batch completeness, a flag for batches over one million cents, and an explicit demo boundary. I can issue a demo report directly here too. Every report is marked demo, and nothing moves real money.

**1:40–1:50 — Close**

> TrustLink is a small building block for the open agentic web: signed identities, a pinned signer, and consent before cross-site actions. Both live sites and the source code are linked on the Devpost page. Thanks for watching.

### Video checklist



* [x] Final video rendered: `TrustLink-demo.mp4` (1920x1080, 1:56, entrant's own recorded voice, live-site screenshots + labelled flow diagram).

* [x] Upload `TrustLink-demo.mp4` to YouTube as **Public** (title, description, tags set from `YOUTUBE_UPLOAD.md`; audience: not made for kids; AI disclosure: No): **https://youtu.be/2k1VXrrNaQM**.

* [x] Browser address bar visible in the live-site screenshots; no API keys, tokens, emails or personal tabs are shown in the final video.



***

## Devpost submission checklist



* [x] Project name: `TrustLink`

* [x] Tagline: `Signed identities and a consent-gated handoff between two open agentic websites.`

* [x] **Website URL:** `https://trustlink-payroll.surge.sh/` (also mention `https://trustlink-audit.surge.sh/` in the description)

* [x] **Video URL:** `https://youtu.be/2k1VXrrNaQM` (YouTube public link)

* [x] **Screenshots:** required judge screenshot uploaded (`screenshot-01-payroll-home.png`); all four screenshots uploaded to the public Project Image gallery with captions (`screenshot-01-payroll-home.png` through `screenshot-04-audit-report.png`).

* [x] **Text description:** full story pasted (Inspiration → What's next + Testing instructions for judges).

* [x] **Built with:** JavaScript, Node.js, HTML, CSS, GitHub, Web3, JSON.

* [x] **Repository:** `https://github.com/JackBean2134/trustlink-agentic-web` (public)

* [x] Save as draft, review, then submit before **2027-01-12 00:00 Beijing time**.

**Submission status:** Submitted successfully on 2026-12-28. Devpost confirmation banner: “Project submitted! Continue to edit your project until the hackathon deadline: January 11, 2027 at 11:00am EST.” Public page: https://devpost.com/software/trustlink-yg5x4u. Submission remains editable until the deadline.

### Short description version (if the form has a character limit)

> TrustLink is a two-site open agentic network for signed identity and consent. TrustLink Payroll exposes a payroll assistant and an auditor agent; TrustLink Audit exposes a read-only audit policy and demo report generator. Payroll pins the Audit site's EIP-191 signer, downloads its manifest, network file and signature, and re-verifies both hashes and signatures in the visitor's browser. The auditor verifies the partner before a consent-gated cross-site call. Everything is static, browser-only, uses the visitor's own Google AI Studio key, and is explicitly marked as a simulation: no real money, wallets or legal certification.



***

## Files in this pack



* `screenshot-01-payroll-home.png` — live Payroll home.

* `screenshot-02-verified-identity.png` — live signature verification returning `verified: true` and matching signer.

* `screenshot-03-audit-policy.png` — live Audit policy and sample report form.

* `screenshot-04-audit-report.png` — live Audit demo report `AUD-0001`.

* `TrustLink-demo.mp4` — final 1:56 demo video (1920x1080, H.264 + AAC).

* `voiceover-final.wav` / `voiceover-final.m4a` — final processed narration.

* `voice-01.mp3` … `voice-05.mp3` — original five narration recordings.

* `TrustLink-demo.srt` — subtitle file.

* `youtube-thumbnail.png` — video thumbnail.

* `YOUTUBE_UPLOAD.md` — title, description, tags and upload settings.