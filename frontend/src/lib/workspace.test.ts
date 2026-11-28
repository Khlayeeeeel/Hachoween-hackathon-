import { describe, expect, it } from "vitest";
import { buildDeterministicGraphLayout } from "@/lib/graph/layout";
import { HERO_DEMO_INVESTIGATION, SIMULATION_NOTICE } from "@/lib/data/heroCase";
import { useMirageStore } from "@/lib/store";

describe("Workspace mode & deterministic graph layout (Step 02)", () => {
  it("preserves hero case demo honesty and trace references", () => {
    expect(HERO_DEMO_INVESTIGATION.engine_mode).toBe("demo");
    expect(HERO_DEMO_INVESTIGATION.simulated).toBe(true);
    expect(HERO_DEMO_INVESTIGATION.simulation_notice).toBe(SIMULATION_NOTICE);

    const nodeIds = new Set(HERO_DEMO_INVESTIGATION.graph.nodes.map((n) => n.id));
    for (const edge of HERO_DEMO_INVESTIGATION.graph.edges) {
      expect(nodeIds.has(edge.source)).toBe(true);
      expect(nodeIds.has(edge.target)).toBe(true);
    }
    for (const evt of HERO_DEMO_INVESTIGATION.timeline) {
      expect(nodeIds.has(evt.entity_id)).toBe(true);
    }
  });

  it("computes deterministic Dagre positions and dims unrelated nodes", () => {
    const first = buildDeterministicGraphLayout(
      HERO_DEMO_INVESTIGATION.graph.nodes,
      HERO_DEMO_INVESTIGATION.graph.edges,
      "node-tx-001",
      null,
      []
    );
    const second = buildDeterministicGraphLayout(
      HERO_DEMO_INVESTIGATION.graph.nodes,
      HERO_DEMO_INVESTIGATION.graph.edges,
      "node-tx-001",
      null,
      []
    );

    expect(first.nodes.map((n) => n.position)).toEqual(
      second.nodes.map((n) => n.position)
    );
    const selected = first.nodes.find((n) => n.id === "node-tx-001");
    const unrelated = first.nodes.find((n) => n.id === "node-vehicle-001");
    expect(selected?.data.isSelected).toBe(true);
    expect(selected?.data.isDimmed).toBe(false);
    expect(unrelated?.data.isDimmed).toBe(true);
  });

  it("updates Zustand workspace mode and investigation selection cleanly", () => {
    const store = useMirageStore.getState();
    store.setActiveMode("investigations");
    expect(useMirageStore.getState().activeMode).toBe("investigations");

    store.selectFinding("finding-001");
    expect(useMirageStore.getState().selectedFindingId).toBe("finding-001");
    expect(useMirageStore.getState().graphViewMode).toBe("investigation");

    store.clearInvestigationSelection();
    expect(useMirageStore.getState().selectedFindingId).toBeNull();
  });
});
