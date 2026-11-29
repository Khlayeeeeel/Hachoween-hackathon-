"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  ChevronRight,
  FileText,
  GitBranch,
  HardDrive,
  Home,
  Lock,
  Mic,
  Monitor,
  Settings,
} from "lucide-react";
import { logout } from "@/lib/auth";
import { useMirageStore, type WorkspaceMode } from "@/lib/store";
import { StatusBadge } from "@/components/StatusBadge";
import type { HealthStatus } from "@/types/contracts";

interface WorkspaceShellProps {
  children: React.ReactNode;
  initialHealth?: HealthStatus | null;
}

export function WorkspaceShell({
  children,
  initialHealth = null,
}: WorkspaceShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { activeMode, setActiveMode } = useMirageStore();
  const [health, setHealth] = React.useState<HealthStatus | null>(initialHealth);

  useEffect(() => {
    if (pathname.startsWith("/workspace/investigations")) {
      setActiveMode("investigations");
    } else if (
      pathname.startsWith("/workspace/documents") ||
      pathname.startsWith("/workspace/knowledge")
    ) {
      setActiveMode("documents");
    }
  }, [pathname, setActiveMode]);

  useEffect(() => {
    let active = true;
    fetch("/api/health", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: HealthStatus | null) => {
        if (active && data) {
          setHealth(data);
        }
      })
      .catch(() => {
        // Keep previous or null health silently
      });
    return () => {
      active = false;
    };
  }, [pathname]);

  const handleModeSwitch = (mode: WorkspaceMode) => {
    setActiveMode(mode);
    if (mode === "documents") {
      router.push("/workspace/documents");
    } else {
      router.push("/workspace/investigations");
    }
  };

  const segments = pathname.split("/").filter(Boolean);

  const navItems = [
    { href: "/workspace", label: "Workspace", icon: Home, exact: true },
    {
      href: "/workspace/documents",
      label: "Documents",
      icon: FileText,
      exact: false,
    },
    {
      href: "/workspace/knowledge",
      label: "Knowledge",
      icon: BookOpen,
      exact: false,
    },
    {
      href: "/workspace/investigations",
      label: "Investigations",
      icon: GitBranch,
      exact: false,
    },
    {
      href: "/workspace/assistant",
      label: "Assistant",
      icon: Mic,
      exact: false,
    },
    {
      href: "/workspace/settings/system",
      label: "System",
      icon: Settings,
      exact: false,
    },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-mirage-bg text-mirage-ivory">
      <header className="border-b border-mirage-border bg-mirage-surface">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 lg:px-6">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="flex items-center gap-2 rounded px-1.5 py-1 text-sm font-semibold tracking-wider text-mirage-ivory hover:bg-mirage-bg focus-visible:outline focus-visible:outline-2 focus-visible:outline-mirage-accent"
            >
              <span className="inline-block h-2.5 w-2.5 rounded-sm bg-mirage-accent" />
              MIRAGE
            </Link>

            <span className="inline-flex items-center gap-1.5 rounded border border-mirage-border bg-mirage-bg px-2.5 py-0.5 text-xs text-mirage-muted">
              <HardDrive className="h-3.5 w-3.5 text-mirage-accent" aria-hidden="true" />
              Local workspace (loopback)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="Product mode switcher"
              className="inline-flex rounded border border-mirage-border bg-mirage-bg p-0.5"
            >
              <button
                type="button"
                onClick={() => handleModeSwitch("documents")}
                aria-pressed={activeMode === "documents"}
                className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-mirage-accent ${
                  activeMode === "documents"
                    ? "bg-mirage-accent text-white"
                    : "text-mirage-muted hover:text-mirage-ivory"
                }`}
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                Documents
              </button>
              <button
                type="button"
                onClick={() => handleModeSwitch("investigations")}
                aria-pressed={activeMode === "investigations"}
                className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-mirage-accent ${
                  activeMode === "investigations"
                    ? "bg-mirage-warning text-mirage-bg"
                    : "text-mirage-muted hover:text-mirage-ivory"
                }`}
              >
                <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                Investigations
              </button>
            </div>

            <Link
              href="/desktop"
              className="inline-flex items-center gap-1.5 rounded border border-mirage-border bg-mirage-bg px-2.5 py-1 text-xs text-mirage-ivory hover:border-mirage-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-mirage-accent"
            >
              <Monitor className="h-3.5 w-3.5 text-mirage-accent" aria-hidden="true" />
              Desktop Shell
            </Link>

            <button
              type="button"
              onClick={() => logout()}
              title="Lock workstation (Passphrase: hackween)"
              className="inline-flex items-center gap-1.5 rounded border border-mirage-border bg-mirage-bg px-2.5 py-1 text-xs text-mirage-muted hover:border-mirage-accent hover:text-mirage-ivory transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-mirage-accent"
            >
              <Lock className="h-3.5 w-3.5 text-mirage-accent" aria-hidden="true" />
              Lock
            </button>

            <Link
              href="/workspace/settings/system"
              aria-label="System service status"
              className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-mirage-accent"
            >
              <StatusBadge
                state={health?.status ?? "unavailable"}
                label={`System: ${health?.status ?? "checking"}`}
              />
            </Link>
          </div>
        </div>

        <nav
          aria-label="Workspace navigation"
          className="border-t border-mirage-border/70 bg-mirage-bg/60"
        >
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 overflow-x-auto px-4 py-1.5 lg:px-6">
            <div className="flex items-center gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = item.exact
                  ? pathname === item.href
                  : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-mirage-accent ${
                      isActive
                        ? "bg-mirage-surface text-mirage-ivory ring-1 ring-mirage-border"
                        : "text-mirage-muted hover:bg-mirage-surface/60 hover:text-mirage-ivory"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    {item.label}
                  </Link>
                );
              })}
            </div>

            <ol
              aria-label="Breadcrumb"
              className="hidden items-center gap-1 text-xs text-mirage-muted md:flex"
            >
              {segments.map((seg, idx) => {
                const href = "/" + segments.slice(0, idx + 1).join("/");
                const isLast = idx === segments.length - 1;
                return (
                  <li key={href} className="flex items-center gap-1">
                    {idx > 0 && (
                      <ChevronRight className="h-3 w-3 opacity-60" aria-hidden="true" />
                    )}
                    {isLast ? (
                      <span className="font-mono text-mirage-ivory">{seg}</span>
                    ) : (
                      <Link
                        href={href}
                        className="font-mono hover:text-mirage-ivory focus-visible:outline focus-visible:outline-2 focus-visible:outline-mirage-accent"
                      >
                        {seg}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ol>
          </div>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 lg:px-6">
        {children}
      </main>
    </div>
  );
}
