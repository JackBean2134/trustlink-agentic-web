// Demo audit policy data shared by the page and the action bridge.
// No real audit conclusions, personal data or legal advice are stored here.

export class AuditData {
  static POLICY = {
    policyId: "TLA-POL-2026-12",
    version: 1,
    name: "TrustLink Compliance Audit Policy (Demo)",
    summary: "A small rulebook for reviewing staged payroll batches in the TrustLink demo.",
    rules: [
      {
        id: "AUD-001",
        title: "Batch completeness",
        description:
          "A batch must name at least one employee and state its total in integer cents. Empty or malformed batches fail review.",
      },
      {
        id: "AUD-002",
        title: "Four-eyes approval",
        description:
          "A batch whose total is over 1,000,000 cents (10,000.00 USDC demo units) is flagged as needing dual approval before submission.",
      },
      {
        id: "AUD-003",
        title: "Demo boundary",
        description:
          "This site never moves money, never signs transactions and never issues a legal certification. Every report is marked demo.",
      },
    ],
    limits: {
      cannot: [
        "No real money movement or on-chain transactions",
        "No legal, tax or accounting certification",
        "No access to real employee records beyond the facts in the request",
      ],
    },
  };

  static SAMPLE = {
    batchId: "BATCH-0001",
    employeeCount: 2,
    totalCents: 780000,
    currency: "USDC",
    note: "Sample batch for an audit walkthrough; demo data only.",
  };
}