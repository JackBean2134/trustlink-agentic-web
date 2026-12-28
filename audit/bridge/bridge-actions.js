// Read actions TrustLink Audit shares with its approved partner sites.
// The bridge runs in a hidden frame on this site's origin, with no page and no DOM state.
import { AuditData } from "../audit-data.js";

class BridgeActions {
  /**
   * Exact origins allowed to call these reads. Add the deployed Payroll origin here when
   * it changes; never use "*" because audit reports can contain caller-supplied subjects.
   */
  static CALLERS = ["https://trustlink-payroll.surge.sh", "http://localhost:8083"];

  static registerActions(actions) {
    actions.register(BridgeActions.readPolicyAction());
  }

  static readPolicyAction() {
    return {
      name: "get_audit_policy",
      description:
        "Read the demo compliance audit policy (rules AUD-001 to AUD-003, the dual-approval threshold, the sample batch and what this site cannot do). Changes nothing. Call it before answering questions about audit rules or deciding whether a batch needs dual approval.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.CALLERS,
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: BridgeActions.readPolicy,
    };
  }

  static readPolicy() {
    return {
      version: 0,
      demo: true,
      policy: structuredClone(AuditData.POLICY),
      sampleBatch: structuredClone(AuditData.SAMPLE),
      limits: structuredClone(AuditData.POLICY.limits),
    };
  }
}

export const registerActions = BridgeActions.registerActions;