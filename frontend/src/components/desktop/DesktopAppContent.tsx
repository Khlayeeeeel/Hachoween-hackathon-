"use client";

import React from "react";
import { AssistantView } from "@/components/views/AssistantView";
import { DesktopSettingsView } from "@/components/views/DesktopSettingsView";
import { DocumentDetailView } from "@/components/views/DocumentDetailView";
import { DocumentsView } from "@/components/views/DocumentsView";
import { FilesView } from "@/components/views/FilesView";
import { InvestigationRoomView } from "@/components/views/InvestigationRoomView";
import { InvestigationsView } from "@/components/views/InvestigationsView";
import { KnowledgeView } from "@/components/views/KnowledgeView";
import { SystemStatusView } from "@/components/views/SystemStatusView";
import { TerminalView } from "@/components/views/TerminalView";
import type { DesktopWindowInstance } from "@/lib/desktop/windowStore";

interface DesktopAppContentProps {
  win: DesktopWindowInstance;
}

export function DesktopAppContent({ win }: DesktopAppContentProps) {
  switch (win.appId) {
    case "files":
      return <FilesView />;
    case "terminal":
      return <TerminalView windowId={win.windowId} />;
    case "documents":
      return win.params?.documentId ? (
        <DocumentDetailView documentId={win.params.documentId} />
      ) : (
        <DocumentsView />
      );
    case "knowledge":
      return <KnowledgeView />;
    case "investigations":
      return win.params?.investigationId ? (
        <InvestigationRoomView investigationId={win.params.investigationId} />
      ) : (
        <InvestigationsView />
      );
    case "assistant":
      return <AssistantView />;
    case "system_monitor":
      return <SystemStatusView />;
    case "settings":
      return <DesktopSettingsView />;
  }
}
