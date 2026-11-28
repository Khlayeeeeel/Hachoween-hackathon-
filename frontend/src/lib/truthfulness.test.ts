import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SIMULATION_NOTICE } from "@/lib/data/heroCase";

describe("Truthfulness & Mode Boundary Audit (Step 08)", () => {
  it("keeps Document Intelligence views free of fraud, risk score, or XGBoost wording", () => {
    const docsView = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/views/DocumentsView.tsx"),
      "utf8"
    );
    const detailView = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/views/DocumentDetailView.tsx"),
      "utf8"
    );
    const combined = `${docsView}\n${detailView}`.toLowerCase();

    expect(combined).toContain("no investigation scoring");
    expect(combined).not.toContain("fraud");
    expect(combined).not.toContain("risk_index");
    expect(combined).not.toContain("xgboost");
  });

  it("ensures Investigation views always reference the exact simulation notice", () => {
    const invList = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/views/InvestigationsView.tsx"),
      "utf8"
    );
    const invRoom = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/views/InvestigationRoomView.tsx"),
      "utf8"
    );
    expect(invList).toContain("SIMULATION_NOTICE");
    expect(invRoom).toContain("SIMULATION_NOTICE");
    expect(SIMULATION_NOTICE).toBe(
      "Simulated investigation result — XGBoost service is not connected."
    );
  });
});
