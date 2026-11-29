"use client";

import React from "react";
import {
  Activity,
  BookOpen,
  FileText,
  FolderOpen,
  GitBranch,
  Mic,
  Settings,
  TerminalSquare,
} from "lucide-react";
import type { DesktopAppId } from "@/lib/desktop/appRegistry";

export function getDesktopAppIcon(appId: DesktopAppId) {
  switch (appId) {
    case "files":
      return FolderOpen;
    case "terminal":
      return TerminalSquare;
    case "documents":
      return FileText;
    case "knowledge":
      return BookOpen;
    case "investigations":
      return GitBranch;
    case "assistant":
      return Mic;
    case "system_monitor":
      return Activity;
    case "settings":
      return Settings;
  }
}

export function DesktopAppIcon({
  appId,
  className = "h-4 w-4",
}: {
  appId: DesktopAppId;
  className?: string;
}) {
  const Icon = getDesktopAppIcon(appId);
  return <Icon className={className} aria-hidden="true" />;
}
