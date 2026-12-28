// TrustLink Audit page state and operations.
// The page's own form, the agent runtime (site-actions.js) and partners that call this
// site's bridge all run the same rules in the page or in the bridge module.

import { AuditData } from "./audit-data.js";

export class AuditPage {
  constructor() {
    this.version = 0;
    this.reports = [];
    this.lastReport = null;
    this.reportCounter = 0;
  }

  getState() {
    return {
      version: this.version,
      demo: true,
      policy: structuredClone(AuditData.POLICY),
      sampleBatch: structuredClone(AuditData.SAMPLE),
      reportCount: this.reports.length,
      lastReport: this.lastReport ? structuredClone(this.lastReport) : null,
      limits: structuredClone(AuditData.POLICY.limits),
    };
  }

  /**
   * Read-only rule check for a proposed audit request. Returns the findings the demo
   * policy would attach, without storing anything.
   */
  checkAuditRequest(args) {
    const subject = typeof args?.subject === "string" ? args.subject.trim() : "";
    if (!subject) {
      return { ok: false, reason: "Give a short subject for the audit report.", field: "subject" };
    }
    if (subject.length > 140) {
      return { ok: false, reason: "Keep the audit subject under 140 characters.", field: "subject" };
    }
    const employeeCount = args?.employeeCount;
    if (!Number.isInteger(employeeCount) || employeeCount < 1 || employeeCount > 500) {
      return {
        ok: false,
        reason: "employeeCount must be a whole number from 1 to 500.",
        field: "employeeCount",
      };
    }
    const totalCents = args?.totalCents;
    if (!Number.isInteger(totalCents) || totalCents < 0 || totalCents > 1000000000000) {
      return {
        ok: false,
        reason: "totalCents must be a non-negative whole number of cents.",
        field: "totalCents",
      };
    }
    const findings = [];
    findings.push({
      ruleId: "AUD-001",
      status: "pass",
      note: `Batch has ${employeeCount} employee(s) and a total of ${totalCents} cents.`,
    });
    const dualApproval = totalCents > 1000000;
    findings.push({
      ruleId: "AUD-002",
      status: dualApproval ? "requires_action" : "pass",
      note: dualApproval
        ? "Total is over 1,000,000 cents, so dual approval is required before submission."
        : "Total is at or below 1,000,000 cents; no extra dual-approval flag in this demo.",
    });
    findings.push({
      ruleId: "AUD-003",
      status: "info",
      note: "Demo report only: not a legal, tax or accounting certification.",
    });
    return {
      ok: true,
      subject,
      employeeCount,
      totalCents,
      currency: "USDC",
      batchId: typeof args?.batchId === "string" && args.batchId.trim() ? args.batchId.trim().slice(0, 60) : null,
      decision: dualApproval ? "needs_dual_approval" : "cleared_in_demo",
      findings,
    };
  }

  /**
   * Issue a demo audit report. A write: the report is appended to this session only and
   * the action can be repeated. No money, signature or legal claim is created.
   */
  issueAuditReport(args) {
    const check = this.checkAuditRequest(args);
    if (!check.ok) {
      return check;
    }
    this.reportCounter += 1;
    const report = {
      reportId: `AUD-${String(this.reportCounter).padStart(4, "0")}`,
      policyId: AuditData.POLICY.policyId,
      policyVersion: AuditData.POLICY.version,
      subject: check.subject,
      batchId: check.batchId,
      employeeCount: check.employeeCount,
      totalCents: check.totalCents,
      currency: check.currency,
      decision: check.decision,
      findings: check.findings,
      issuedAt: new Date().toISOString(),
      demo: true,
    };
    this.reports.push(report);
    this.lastReport = report;
    this.version += 1;
    return { ok: true, report: structuredClone(report), version: this.version };
  }
}

export const Auditor = {
  page: new AuditPage(),
};

// Expose the page for the simple manual UI. Guarded so Node tests can import the module.
if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", () => {
    renderManualUi();
  });
}

function renderManualUi() {
  const page = Auditor.page;
  const policyList = document.querySelector("#policy-rules");
  if (policyList) {
    policyList.innerHTML = "";
    for (const rule of AuditData.POLICY.rules) {
      const item = document.createElement("li");
      const title = document.createElement("strong");
      title.textContent = `${rule.id} · ${rule.title}: `;
      item.append(title, document.createTextNode(rule.description));
      policyList.append(item);
    }
  }
  const form = document.querySelector("#audit-form");
  if (form && !form.dataset.bound) {
    form.dataset.bound = "1";
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const data = new FormData(form);
      const result = page.issueAuditReport({
        subject: String(data.get("subject") || ""),
        employeeCount: Number(data.get("employeeCount") || 0),
        totalCents: Number(data.get("totalCents") || 0),
        batchId: String(data.get("batchId") || ""),
      });
      const output = document.querySelector("#audit-output");
      if (output) {
        output.textContent = JSON.stringify(result, null, 2);
      }
    });
  }
  const output = document.querySelector("#audit-output");
  if (output && !output.textContent) {
    output.textContent = JSON.stringify({ ok: true, state: page.getState() }, null, 2);
  }
}