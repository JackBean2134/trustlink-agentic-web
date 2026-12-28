// Registers TrustLink Audit's operations with the agent runtime.
import { Auditor } from "./script.js";

class SiteActions {
  static registerActions(actions) {
    actions.register(SiteActions.readPolicyAction());
    actions.register(SiteActions.issueReportAction());
  }

  static readPolicyAction() {
    return {
      name: "get_audit_policy",
      description:
        "Read the demo compliance audit policy: its rules AUD-001 to AUD-003, the thresholds, a sample batch, the latest issued report and what this demo cannot do. Call it before answering questions about audit rules or deciding whether a batch needs dual approval.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: SiteActions.readPolicy,
    };
  }

  static readPolicy() {
    return Auditor.page.getState();
  }

  static issueReportAction() {
    return {
      name: "issue_audit_report",
      description:
        "Issue a demo compliance audit report for a proposed payroll batch. Returns a report id, a decision (cleared_in_demo or needs_dual_approval), rule findings and demo true. This is a demo record only: it moves no money, signs nothing and is not a legal or accounting certification.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["subject", "employeeCount", "totalCents"],
        properties: {
          subject: {
            type: "string",
            maxLength: 140,
            description: "Short subject for the report, for example the batch id and purpose.",
          },
          batchId: {
            type: "string",
            maxLength: 60,
            description: "Optional staged batch id from the calling site.",
          },
          employeeCount: {
            type: "integer",
            minimum: 1,
            maximum: 500,
            description: "How many employees the batch covers.",
          },
          totalCents: {
            type: "integer",
            minimum: 0,
            description: "Batch total in integer cents (demo USDC units).",
          },
        },
      },
      execute: SiteActions.issueReport,
    };
  }

  static issueReport(args) {
    return Auditor.page.issueAuditReport(args);
  }
}

export const registerActions = SiteActions.registerActions;