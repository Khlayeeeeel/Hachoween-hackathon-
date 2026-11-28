export type DesktopAppId =
  | "files"
  | "terminal"
  | "documents"
  | "knowledge"
  | "investigations"
  | "assistant"
  | "system_monitor"
  | "settings";

export interface DesktopAppDefinition {
  id: DesktopAppId;
  title: string;
  description: string;
  multiInstance: boolean;
  defaultWidth: number;
  defaultHeight: number;
  minWidth: number;
  minHeight: number;
  defaultRoute: string;
}

export const DESKTOP_APP_REGISTRY: Record<DesktopAppId, DesktopAppDefinition> = {
  files: {
    id: "files",
    title: "Files",
    description: "Workspace-confined local file manager",
    multiInstance: false,
    defaultWidth: 820,
    defaultHeight: 540,
    minWidth: 480,
    minHeight: 360,
    defaultRoute: "/desktop?app=files",
  },
  terminal: {
    id: "terminal",
    title: "Terminal",
    description: "Sandboxed local PTY shell (/workspace)",
    multiInstance: true,
    defaultWidth: 780,
    defaultHeight: 480,
    minWidth: 440,
    minHeight: 300,
    defaultRoute: "/desktop?app=terminal",
  },
  documents: {
    id: "documents",
    title: "Documents",
    description: "Document Intelligence (no fraud scoring)",
    multiInstance: false,
    defaultWidth: 920,
    defaultHeight: 600,
    minWidth: 520,
    minHeight: 380,
    defaultRoute: "/workspace/documents",
  },
  knowledge: {
    id: "knowledge",
    title: "Knowledge",
    description: "Private local retrieval & cited Q&A",
    multiInstance: false,
    defaultWidth: 880,
    defaultHeight: 580,
    minWidth: 500,
    minHeight: 360,
    defaultRoute: "/workspace/knowledge",
  },
  investigations: {
    id: "investigations",
    title: "Investigations",
    description: "Cross-sector identity graph & demo engine",
    multiInstance: false,
    defaultWidth: 1020,
    defaultHeight: 640,
    minWidth: 600,
    minHeight: 420,
    defaultRoute: "/workspace/investigations/inv-hero-001",
  },
  assistant: {
    id: "assistant",
    title: "Assistant",
    description: "Allowlisted push-to-talk command layer",
    multiInstance: false,
    defaultWidth: 700,
    defaultHeight: 540,
    minWidth: 420,
    minHeight: 340,
    defaultRoute: "/workspace/assistant",
  },
  system_monitor: {
    id: "system_monitor",
    title: "System Monitor",
    description: "Real component health & service diagnostics",
    multiInstance: false,
    defaultWidth: 780,
    defaultHeight: 520,
    minWidth: 460,
    minHeight: 340,
    defaultRoute: "/workspace/settings/system",
  },
  settings: {
    id: "settings",
    title: "Settings",
    description: "Workstation layout, keyboard & kiosk capabilities",
    multiInstance: false,
    defaultWidth: 720,
    defaultHeight: 520,
    minWidth: 440,
    minHeight: 340,
    defaultRoute: "/desktop?app=settings",
  },
};

export const DESKTOP_APP_LIST: DesktopAppDefinition[] = Object.values(
  DESKTOP_APP_REGISTRY
);
