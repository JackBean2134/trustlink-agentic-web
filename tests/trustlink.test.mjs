// Node tests for TrustLink Payroll, TrustLink Audit and the signed-identity layer.
// Run from the repository root: node --test tests/*.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { AuditPage } from "../audit/script.js";
import { PayrollPage } from "../payroll/script.js";
import { trustLinkMessage, verifyTrustLinkSignature } from "../tools/verify-core.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

async function sha256File(file) {
  const bytes = await readFile(file);
  return createHash("sha256").update(bytes).digest("hex");
}

test("payroll stages, validates and submits a demo batch", () => {
  const page = new PayrollPage();
  const initial = page.getState();
  assert.equal(initial.demo, true);
  assert.equal(initial.employees.length, 4);
  assert.equal(initial.partnerLink, "https://trustlink-audit.surge.sh/");

  const invalid = page.stageBatch({ employeeIds: [] });
  assert.equal(invalid.ok, false);

  const staged = page.stageBatch({ employeeIds: ["emp-001", "emp-002"] });
  assert.equal(staged.ok, true);
  assert.equal(staged.stagedBatch.batchId, "BATCH-0001");
  assert.equal(staged.stagedBatch.totalCents, 780000);
  assert.equal(staged.version, 1);

  const stale = page.submitPayroll({ expectedVersion: 0 });
  assert.equal(stale.ok, false);
  assert.match(stale.reason, /expected version 0, current 1/);

  const submitted = page.submitPayroll({ expectedVersion: 1 });
  assert.equal(submitted.ok, true);
  assert.equal(submitted.receipt.payrollId, "PAY-0001");
  assert.equal(submitted.receipt.totalCents, 780000);
  assert.equal(page.getState().stagedBatch, null);
  assert.equal(page.submitPayroll({ expectedVersion: 2 }).ok, false);
});

test("audit policy issues a cleared or dual-approval demo report", () => {
  const page = new AuditPage();
  const state = page.getState();
  assert.equal(state.policy.policyId, "TLA-POL-2026-12");
  assert.equal(state.policy.rules.length, 3);

  const cleared = page.issueAuditReport({
    subject: "Review demo batch BATCH-0001",
    batchId: "BATCH-0001",
    employeeCount: 2,
    totalCents: 780000,
  });
  assert.equal(cleared.ok, true);
  assert.equal(cleared.report.reportId, "AUD-0001");
  assert.equal(cleared.report.decision, "cleared_in_demo");
  assert.equal(cleared.report.findings.find((f) => f.ruleId === "AUD-002").status, "pass");
  assert.equal(cleared.report.demo, true);

  const flagged = page.issueAuditReport({
    subject: "Large batch review",
    employeeCount: 12,
    totalCents: 1000001,
  });
  assert.equal(flagged.ok, true);
  assert.equal(flagged.report.decision, "needs_dual_approval");
  assert.equal(flagged.report.findings.find((f) => f.ruleId === "AUD-002").status, "requires_action");

  const empty = page.issueAuditReport({ subject: " ", employeeCount: 1, totalCents: 1 });
  assert.equal(empty.ok, false);
  const badCount = page.issueAuditReport({ subject: "Bad count", employeeCount: 0, totalCents: 100 });
  assert.equal(badCount.ok, false);
  const badTotal = page.issueAuditReport({ subject: "Bad total", employeeCount: 1, totalCents: -1 });
  assert.equal(badTotal.ok, false);
});

test("audit signature file verifies both public artifacts and rejects tampering", async () => {
  const auditDir = path.join(root, "audit");
  const sigDoc = JSON.parse(await readFile(path.join(auditDir, "signatures", "agent-manifest.sig.json"), "utf8"));
  assert.equal(sigDoc.version, "trustlink-signature/v1");
  assert.equal(sigDoc.signer, "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC");
  assert.ok(sigDoc.artifacts.some((a) => a.path === "agent-manifest.json"));
  assert.ok(sigDoc.artifacts.some((a) => a.path === "trustlink_audit.network.json"));

  for (const artifact of sigDoc.artifacts) {
    const actual = await sha256File(path.join(auditDir, artifact.path));
    assert.equal(actual, artifact.sha256, `${artifact.path} must match its signed digest`);
    const valid = await verifyTrustLinkSignature({
      signer: sigDoc.signer,
      path: artifact.path,
      sha256: actual,
      signature: artifact.signature,
    });
    assert.equal(valid, true, `${artifact.path} signature must verify`);

    const tamperedHash = actual.replace(/^./, (c) => (c === "0" ? "1" : "0"));
    const tampered = await verifyTrustLinkSignature({
      signer: sigDoc.signer,
      path: artifact.path,
      sha256: tamperedHash,
      signature: artifact.signature,
    });
    assert.equal(tampered, false, `${artifact.path} tampered digest must fail`);

    const wrongSigner = await verifyTrustLinkSignature({
      signer: "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
      path: artifact.path,
      sha256: actual,
      signature: artifact.signature,
    });
    assert.equal(wrongSigner, false, `${artifact.path} wrong signer must fail`);
  }

  assert.equal(
    trustLinkMessage("agent-manifest.json", "abc"),
    "TrustLink signed site identity v1\nartifact: agent-manifest.json\nsha256: abc",
  );
});

test("payroll pins the audit signer and allows only the audit peer", async () => {
  const page = new PayrollPage();
  const sigDoc = JSON.parse(
    await readFile(path.join(root, "audit", "signatures", "agent-manifest.sig.json"), "utf8"),
  );
  assert.equal(page.peer.expectedSigner.toLowerCase(), sigDoc.signer.toLowerCase());

  const manifest = JSON.parse(await readFile(path.join(root, "payroll", "agent-manifest.json"), "utf8"));
  assert.ok(Array.isArray(manifest.allowed_peers));
  assert.deepEqual(manifest.allowed_peers, [new URL(page.peer.baseUrl).origin]);
  assert.equal(manifest.peer_policy.mode, "closed");

  const network = JSON.parse(
    await readFile(path.join(root, "payroll", "trustlink_payroll.network.json"), "utf8"),
  );
  const text = JSON.stringify(network);
  assert.ok(text.includes("https://trustlink-audit.surge.sh/trustlink_audit"), "network must name the audit peer URL");
  assert.ok(text.includes("website_verify_peer_signature"), "auditor must expose signature verification");
});

test("payroll's own signature verifies its manifest and network file", async () => {
  const payrollDir = path.join(root, "payroll");
  const sigDoc = JSON.parse(await readFile(path.join(payrollDir, "signatures", "agent-manifest.sig.json"), "utf8"));
  for (const artifact of sigDoc.artifacts) {
    const actual = await sha256File(path.join(payrollDir, artifact.path));
    assert.equal(actual, artifact.sha256, `${artifact.path} must match its signed digest`);
    assert.equal(
      await verifyTrustLinkSignature({
        signer: sigDoc.signer,
        path: artifact.path,
        sha256: actual,
        signature: artifact.signature,
      }),
      true,
    );
  }
});