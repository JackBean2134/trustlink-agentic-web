// TrustLink Payroll page state and operations.
// The page's own buttons, the agent runtime (through site-actions.js) and the
// confirmation dialog (through site.js) all call the same methods on App.page.

class PayrollPage {
  constructor() {
    // Demo data only. No real employees, wallets, money or on-chain transactions.
    this.employees = [
      { id: "emp-001", name: "Amina Yusuf", role: "Protocol Engineer", salaryCents: 420000 },
      { id: "emp-002", name: "Leo Martins", role: "Frontend Engineer", salaryCents: 360000 },
      { id: "emp-003", name: "Sara Chen", role: "Compliance Analyst", salaryCents: 310000 },
      { id: "emp-004", name: "Tobias Reed", role: "Developer Advocate", salaryCents: 290000 },
    ];
    this.version = 0;
    this.stagedBatch = null;
    this.lastPayroll = null;
    this.batchCounter = 0;
    this.payrollCounter = 0;
  }

  catalogIds() {
    return this.employees.map((employee) => employee.id);
  }

  getState() {
    return {
      version: this.version,
      currency: "USDC",
      employees: this.employees.map((employee) => ({ ...employee })),
      stagedBatch: this.stagedBatch ? structuredClone(this.stagedBatch) : null,
      lastPayroll: this.lastPayroll ? structuredClone(this.lastPayroll) : null,
      demo: true,
      limits: {
        canSubmit: "Only a staged batch can be submitted once; this demo never sends real payments or transactions.",
        cannot: [
          "No real money or on-chain transfer",
          "No bank account or payroll tax filing",
          "No employee records outside this page",
        ],
      },
    };
  }

  /**
   * Stage a batch of employees for review. Reversible: staging again replaces it.
   */
  stageBatch(args) {
    const ids = Array.isArray(args?.employeeIds) ? args.employeeIds : [];
    if (ids.length === 0) {
      return { ok: false, reason: "Choose at least one employee.", field: "employeeIds" };
    }
    const uniqueIds = [...new Set(ids)];
    if (uniqueIds.length !== ids.length) {
      return { ok: false, reason: "Each employee can only appear once in a batch.", field: "employeeIds" };
    }
    const byId = new Map(this.employees.map((employee) => [employee.id, employee]));
    const lines = [];
    for (const id of uniqueIds) {
      const employee = byId.get(id);
      if (!employee) {
        return { ok: false, reason: `Unknown employee id: ${id}.`, field: "employeeIds" };
      }
      lines.push({ ...employee });
    }
    const totalCents = lines.reduce((sum, line) => sum + line.salaryCents, 0);
    this.batchCounter += 1;
    this.stagedBatch = {
      batchId: `BATCH-${String(this.batchCounter).padStart(4, "0")}`,
      lines,
      totalCents,
      currency: "USDC",
      note: typeof args.note === "string" ? args.note.slice(0, 200) : "",
    };
    this.version += 1;
    return { ok: true, stagedBatch: structuredClone(this.stagedBatch), version: this.version };
  }

  /**
   * Read-only check used by both submitPayroll and the confirmation dialog.
   */
  checkPayroll(args) {
    if (!this.stagedBatch) {
      return { ok: false, reason: "No batch is staged yet. Stage a batch first." };
    }
    if (args?.expectedVersion !== this.version) {
      return {
        ok: false,
        reason: `The page changed after you read it (expected version ${args?.expectedVersion}, current ${this.version}). Read the payroll state again.`,
      };
    }
    return {
      ok: true,
      ...structuredClone(this.stagedBatch),
      version: this.version,
    };
  }

  /**
   * Irreversible demo action: mark the staged batch as submitted. Nothing is sent on-chain
   * or to any payment network.
   */
  submitPayroll(args) {
    const check = this.checkPayroll(args);
    if (!check.ok) {
      return check;
    }
    this.payrollCounter += 1;
    const receipt = {
      payrollId: `PAY-${String(this.payrollCounter).padStart(4, "0")}`,
      batchId: this.stagedBatch.batchId,
      lines: structuredClone(this.stagedBatch.lines),
      totalCents: this.stagedBatch.totalCents,
      currency: this.stagedBatch.currency,
      submittedAt: new Date().toISOString(),
      demo: true,
    };
    this.lastPayroll = receipt;
    this.stagedBatch = null;
    this.version += 1;
    return { ok: true, receipt, version: this.version };
  }

  /**
   * Placeholder for the signed-identity layer (Day 9). It will fetch the audit peer's
   * signature file and verify the signed manifest/network hashes in the browser.
   */
  verifyPeerSignature() {
    return {
      ok: false,
      reason: "No signed audit peer is configured yet.",
    };
  }
}

export class App {
  static page = new PayrollPage();
}

// Expose the page for the simple manual UI. Guarded so Node tests can import the module.
if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", () => {
    renderManualUi();
  });
}

function renderManualUi() {
  const page = App.page;
  const table = document.querySelector("#employee-rows");
  const state = page.getState();
  if (table) {
    table.innerHTML = "";
    for (const employee of state.employees) {
      const row = document.createElement("tr");
      const cells = [
        employee.id,
        employee.name,
        employee.role,
        (employee.salaryCents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" }),
      ];
      for (const text of cells) {
        const cell = document.createElement("td");
        cell.textContent = text;
        row.append(cell);
      }
      const selectCell = document.createElement("td");
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.className = "employee-pick";
      checkbox.value = employee.id;
      checkbox.checked = page.stagedBatch?.lines.some((line) => line.id === employee.id) ?? false;
      selectCell.append(checkbox);
      row.append(selectCell);
      table.append(row);
    }
  }
  const stageButton = document.querySelector("#stage-batch");
  if (stageButton) {
    stageButton.onclick = () => {
      const ids = [...document.querySelectorAll(".employee-pick:checked")].map((box) => box.value);
      const result = page.stageBatch({ employeeIds: ids });
      showResult(result);
    };
  }
  const submitButton = document.querySelector("#submit-payroll");
  if (submitButton) {
    submitButton.onclick = () => {
      const result = page.submitPayroll({ expectedVersion: page.version });
      showResult(result);
    };
  }
  showResult({ ok: true, state: page.getState() });
}

function showResult(result) {
  const output = document.querySelector("#payroll-output");
  if (!output) return;
  output.textContent = JSON.stringify(result, null, 2);
  renderManualUiLite();
}

function renderManualUiLite() {
  const page = App.page;
  const table = document.querySelector("#employee-rows");
  if (!table) return;
  for (const box of table.querySelectorAll(".employee-pick")) {
    box.checked = page.stagedBatch?.lines.some((line) => line.id === box.value) ?? false;
  }
}