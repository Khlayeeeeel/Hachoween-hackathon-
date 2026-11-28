"use client";

import React, { memo, useMemo } from "react";
import {
  Background,
  BaseEdge,
  Controls,
  EdgeLabelRenderer,
  getSmoothStepPath,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  type EdgeProps,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  AlertTriangle,
  ArrowLeftRight,
  Building2,
  Calendar,
  Car,
  FileText,
  Shield,
  User,
  Wallet,
} from "lucide-react";
import {
  buildDeterministicGraphLayout,
  type MirageEdgeData,
  type MirageNodeData,
} from "@/lib/graph/layout";
import type { GraphEdge, GraphNode } from "@/types/contracts";

function getNodeIcon(nodeType: string) {
  switch (nodeType) {
    case "Person":
      return User;
    case "Employer":
      return Building2;
    case "BankAccount":
      return Wallet;
    case "Transaction":
      return ArrowLeftRight;
    case "Vehicle":
      return Car;
    case "Policy":
      return Shield;
    case "Event":
      return Calendar;
    case "Finding":
      return AlertTriangle;
    case "Document":
    default:
      return FileText;
  }
}

const MirageGraphNode = memo(function MirageGraphNode({
  data,
}: NodeProps & { data: MirageNodeData }) {
  const Icon = getNodeIcon(data.nodeType);
  const isFinding = data.nodeType === "Finding";

  return (
    <div
      className={`min-w-[205px] max-w-[225px] rounded border px-3 py-2 text-left transition-opacity ${
        isFinding
          ? "border-mirage-warning bg-mirage-surface"
          : data.isSelected
            ? "border-mirage-accent bg-mirage-surface ring-2 ring-mirage-accent/50"
            : "border-mirage-border bg-mirage-surface"
      } ${data.isDimmed ? "opacity-35" : "opacity-100"}`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!h-2 !w-2 !border-mirage-border !bg-mirage-accent"
      />
      <div className="flex items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
            isFinding
              ? "bg-mirage-warning/20 text-mirage-warning"
              : "bg-mirage-bg text-mirage-accent"
          }`}
        >
          <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
          {data.nodeType}
        </span>
        {data.syntheticRef && (
          <span className="truncate font-mono text-[10px] text-mirage-muted">
            {data.syntheticRef}
          </span>
        )}
      </div>
      <div className="mt-1.5 truncate text-xs font-medium text-mirage-ivory">
        {data.label}
      </div>
      <Handle
        type="source"
        position={Position.Right}
        className="!h-2 !w-2 !border-mirage-border !bg-mirage-accent"
      />
    </div>
  );
});

const MirageGraphEdge = memo(function MirageGraphEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
}: EdgeProps & { data?: MirageEdgeData }) {
  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
  });

  const isInferred =
    data?.creationMethod === "inferred" || data?.status !== "confirmed";
  const isDisputed = data?.status === "disputed";
  const strokeColor = isDisputed
    ? "#d99b26"
    : data?.isHighlighted
      ? "#4b83f2"
      : "#4a5568";

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        style={{
          stroke: strokeColor,
          strokeWidth: data?.isHighlighted ? 2.2 : 1.5,
          strokeDasharray: isInferred ? "5 4" : undefined,
          opacity: data?.isDimmed ? 0.25 : 1,
        }}
      />
      {data?.relationship && (
        <EdgeLabelRenderer>
          <div
            style={{
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              opacity: data?.isDimmed ? 0.25 : 1,
            }}
            className={`nodrag nopan pointer-events-auto absolute rounded border px-1.5 py-0.5 font-mono text-[10px] ${
              isDisputed
                ? "border-mirage-warning/60 bg-mirage-bg text-mirage-warning"
                : data.isHighlighted
                  ? "border-mirage-accent/60 bg-mirage-bg text-mirage-ivory"
                  : "border-mirage-border bg-mirage-bg/95 text-mirage-muted"
            }`}
          >
            {data.relationship}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
});

const nodeTypes = { mirageNode: MirageGraphNode };
const edgeTypes = { mirageEdge: MirageGraphEdge };

interface InvestigationGraphProps {
  rawNodes: GraphNode[];
  rawEdges: GraphEdge[];
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  selectedFindingRelatedIds: string[];
  onSelectNode: (nodeId: string | null) => void;
  onSelectEdge: (edgeId: string | null) => void;
}

export function InvestigationGraph({
  rawNodes,
  rawEdges,
  selectedNodeId,
  selectedEdgeId,
  selectedFindingRelatedIds,
  onSelectNode,
  onSelectEdge,
}: InvestigationGraphProps) {
  const { nodes, edges } = useMemo(
    () =>
      buildDeterministicGraphLayout(
        rawNodes,
        rawEdges,
        selectedNodeId,
        selectedEdgeId,
        selectedFindingRelatedIds
      ),
    [
      rawNodes,
      rawEdges,
      selectedNodeId,
      selectedEdgeId,
      selectedFindingRelatedIds,
    ]
  );

  if (rawNodes.length === 0) {
    return (
      <div className="flex h-[380px] items-center justify-center rounded border border-mirage-border bg-mirage-bg text-sm text-mirage-muted">
        No graph entities available for this investigation.
      </div>
    );
  }

  return (
    <div className="relative h-[420px] w-full overflow-hidden rounded border border-mirage-border bg-mirage-bg">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        fitView
        fitViewOptions={{ padding: 0.18 }}
        minZoom={0.4}
        maxZoom={1.6}
        onNodeClick={(_, node) => onSelectNode(node.id)}
        onEdgeClick={(_, edge) => onSelectEdge(edge.id)}
        onPaneClick={() => {
          onSelectNode(null);
          onSelectEdge(null);
        }}
        proOptions={{ hideAttribution: true }}
      >
        <Background color="#222b3d" gap={20} size={1} />
        <Controls className="!border-mirage-border !bg-mirage-surface !text-mirage-ivory" />
        <MiniMap
          nodeColor="#4b83f2"
          maskColor="rgba(11, 15, 23, 0.78)"
          className="!border-mirage-border !bg-mirage-surface"
        />
      </ReactFlow>

      <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-3 rounded border border-mirage-border bg-mirage-surface/95 px-3 py-1.5 text-[11px] text-mirage-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-4 bg-mirage-accent" />
          Evidence-backed (solid)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-4 border-t border-dashed border-mirage-warning" />
          Inferred / Disputed (dashed)
        </span>
      </div>
    </div>
  );
}
