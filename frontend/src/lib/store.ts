import { create } from "zustand";

export type WorkspaceMode = "documents" | "investigations";

interface MirageUiState {
  activeMode: WorkspaceMode;
  setActiveMode: (mode: WorkspaceMode) => void;

  // Document Intelligence UI selection state (never stores fraud/investigation data)
  selectedDocumentId: string | null;
  selectedPageNumber: number;
  selectedTextAnchor: string | null;
  setSelectedDocument: (
    documentId: string | null,
    pageNumber?: number,
    textAnchor?: string | null
  ) => void;

  // Investigation Room coordinated UI selection state
  selectedInvestigationId: string | null;
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  selectedFindingId: string | null;
  selectedEventId: string | null;
  graphViewMode: "identity" | "investigation";
  setSelectedInvestigationId: (id: string | null) => void;
  selectNode: (nodeId: string | null) => void;
  selectEdge: (edgeId: string | null) => void;
  selectFinding: (findingId: string | null) => void;
  selectTimelineEvent: (eventId: string | null, entityId?: string | null) => void;
  setGraphViewMode: (mode: "identity" | "investigation") => void;
  clearInvestigationSelection: () => void;
}

export const useMirageStore = create<MirageUiState>((set) => ({
  activeMode: "documents",
  setActiveMode: (mode) => set({ activeMode: mode }),

  selectedDocumentId: null,
  selectedPageNumber: 1,
  selectedTextAnchor: null,
  setSelectedDocument: (documentId, pageNumber = 1, textAnchor = null) =>
    set({
      selectedDocumentId: documentId,
      selectedPageNumber: pageNumber,
      selectedTextAnchor: textAnchor,
    }),

  selectedInvestigationId: "inv-hero-001",
  selectedNodeId: null,
  selectedEdgeId: null,
  selectedFindingId: null,
  selectedEventId: null,
  graphViewMode: "investigation",
  setSelectedInvestigationId: (id) =>
    set({
      selectedInvestigationId: id,
      selectedNodeId: null,
      selectedEdgeId: null,
      selectedFindingId: null,
      selectedEventId: null,
    }),
  selectNode: (nodeId) =>
    set({
      selectedNodeId: nodeId,
      selectedEdgeId: null,
    }),
  selectEdge: (edgeId) =>
    set({
      selectedEdgeId: edgeId,
      selectedNodeId: null,
    }),
  selectFinding: (findingId) =>
    set({
      selectedFindingId: findingId,
      graphViewMode: findingId ? "investigation" : "identity",
    }),
  selectTimelineEvent: (eventId, entityId = null) =>
    set((state) => ({
      selectedEventId: eventId,
      selectedNodeId: entityId ?? state.selectedNodeId,
      selectedEdgeId: null,
    })),
  setGraphViewMode: (mode) => set({ graphViewMode: mode }),
  clearInvestigationSelection: () =>
    set({
      selectedNodeId: null,
      selectedEdgeId: null,
      selectedFindingId: null,
      selectedEventId: null,
    }),
}));
