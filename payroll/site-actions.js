// Registers TrustLink Payroll's operations with the agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
//
// Every action wraps a method on App.page, so the assistant and the page's own buttons
// share one set of rules. Business rules live in script.js, not here.
import { App } from "./script.js";

class SiteActions {
  static registerActions(actions) {
    actions.register(SiteActions.readStateAction());
    actions.register(SiteActions.stageBatchAction());
    actions.register(SiteActions.submitPayrollAction());
    actions.register(SiteActions.verifyPeerSignatureAction());
  }

  static readStateAction() {
    return {
      name: "get_payroll_state",
      description: "Read the demo employee roster (ids, roles, salaries), the currently staged payroll batch with its total and version, the latest submitted payroll receipt, and what this demo cannot do. Call it before answering any question about employees, salaries, the staged batch or version, and again in each turn that needs current values.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: SiteActions.readState,
    };
  }

  static readState() {
    return App.page.getState();
  }

  static stageBatchAction() {
    return {
      name: "stage_batch",
      description: "Stage a demo payroll batch for the listed employee ids from website_get_payroll_state. Replaces any previous staged batch; loading it costs no money and can be undone by staging another batch. Returns the staged batch with its batch id, lines, total and new version, or ok false with a reason.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["employeeIds"],
        properties: {
          employeeIds: {
            type: "array",
            minItems: 1,
            maxItems: App.page.catalogIds().length,
            items: {
              type: "string",
              enum: App.page.catalogIds(),
            },
            description: "Employee ids from website_get_payroll_state, once each.",
          },
          note: {
            type: "string",
            maxLength: 200,
            description: "Optional short note for this batch.",
          },
        },
      },
      execute: SiteActions.stageBatch,
    };
  }

  static stageBatch(args) {
    return App.page.stageBatch(args);
  }

  static submitPayrollAction() {
    return {
      name: "submit_payroll",
      description: "Submit the currently staged demo payroll batch. This is irreversible in the demo: it creates a receipt and clears the staged batch. In the turn you call it, first call website_get_payroll_state and wait for its result: this needs the current version, and earlier turns' results are not kept. Never ask the visitor to confirm in chat; the browser asks them. Refuses a stale expectedVersion. This demo never sends real money or transactions.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["expectedVersion"],
        properties: {
          expectedVersion: {
            type: "integer",
            minimum: 0,
            description: "The latest version from website_get_payroll_state, or from a stage_batch call made after that read.",
          },
        },
      },
      execute: SiteActions.submitPayroll,
    };
  }

  static submitPayroll(args) {
    return App.page.submitPayroll(args);
  }

  static verifyPeerSignatureAction() {
    return {
      name: "verify_peer_signature",
      description: "Verify the signed identity of a peer TrustLink site (its manifest and network signature) before trusting it. Read-only. Returns the signer address, whether verification passed, and the hashes that were signed. Call it before saying a peer is verified.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {},
      },
      execute: SiteActions.verifyPeerSignature,
    };
  }

  static verifyPeerSignature() {
    return App.page.verifyPeerSignature();
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;