import dagre from "dagre";
import type { Edge, Node } from "@xyflow/react";
import type { GraphEdge, GraphNode } from "@/types/contracts";

export interface MirageNodeData extends Record<string, unknown> {
  nodeType: string;
  label: string;
  syntheticRef?: string | null;
  attributes: Record<string, unknown>;
  isSelected: boolean;
  isDimmed: boolean;
}

export interface MirageEdgeData extends Record<string, unknown> {
  relationship: string;
  creationMethod: "extracted" | "imported" | "inferred";
  status: "confirmed" | "provisional" | "disputed";
  evidenceRef?: string | null;
  validFrom?: string | null;
  validTo?: string | null;
  confidence?: number | null;
  isHighlighted: boolean;
  isDimmed: boolean;
}

export function buildDeterministicGraphLayout(
  rawNodes: GraphNode[],
  rawEdges: GraphEdge[],
  selectedNodeId: string | null,
  selectedEdgeId: string | null,
  selectedFindingRelatedIds: string[]
): { nodes: Node<MirageNodeData>[]; edges: Edge<MirageEdgeData>[] } {
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({ rankdir: "LR", nodesep: 48, ranksep: 90, marginx: 24, marginy: 24 });

  const nodeWidth = 220;
  const nodeHeight = 76;

  for (const n of rawNodes) {
    g.setNode(n.id, { width: nodeWidth, height: nodeHeight });
  }
  for (const e of rawEdges) {
    g.setEdge(e.source, e.target);
  }

  dagre.layout(g);

  // Determine connected neighborhood when a node, edge, or finding is active
  const highlightedNodeIds = new Set<string>(selectedFindingRelatedIds);
  if (selectedNodeId) {
    highlightedNodeIds.add(selectedNodeId);
    for (const e of rawEdges) {
      if (e.source === selectedNodeId) highlightedNodeIds.add(e.target);
      if (e.target === selectedNodeId) highlightedNodeIds.add(e.source);
    }
  }
  if (selectedEdgeId) {
    const activeEdge = rawEdges.find((e) => e.id === selectedEdgeId);
    if (activeEdge) {
      highlightedNodeIds.add(activeEdge.source);
      highlightedNodeIds.add(activeEdge.target);
    }
  }

  const hasFilter = highlightedNodeIds.size > 0;

  const nodes: Node<MirageNodeData>[] = rawNodes.map((n) => {
    const pos = g.node(n.id) ?? { x: 0, y: 0 };
    const isSelected = n.id === selectedNodeId;
    const isDimmed = hasFilter && !highlightedNodeIds.has(n.id);
    return {
      id: n.id,
      type: "mirageNode",
      position: { x: pos.x - nodeWidth / 2, y: pos.y - nodeHeight / 2 },
      data: {
        nodeType: n.node_type,
        label: n.label,
        syntheticRef: n.synthetic_ref,
        attributes: n.attributes,
        isSelected,
        isDimmed,
      },
    };
  });

  const edges: Edge<MirageEdgeData>[] = rawEdges.map((e) => {
    const isSelectedEdge = e.id === selectedEdgeId;
    const touchesSelectedNode =
      selectedNodeId !== null &&
      (e.source === selectedNodeId || e.target === selectedNodeId);
    const touchesFinding =
      selectedFindingRelatedIds.length > 0 &&
      highlightedNodeIds.has(e.source) &&
      highlightedNodeIds.has(e.target);
    const isHighlighted =
      isSelectedEdge || touchesSelectedNode || touchesFinding;
    const isDimmed = hasFilter && !isHighlighted;

    return {
      id: e.id,
      source: e.source,
      target: e.target,
      type: "mirageEdge",
      data: {
        relationship: e.relationship,
        creationMethod: e.creation_method,
        status: e.status,
        evidenceRef: e.evidence_ref,
        validFrom: e.valid_from,
        validTo: e.valid_to,
        confidence: e.confidence,
        isHighlighted,
        isDimmed,
      },
    };
  });

  return { nodes, edges };
}
