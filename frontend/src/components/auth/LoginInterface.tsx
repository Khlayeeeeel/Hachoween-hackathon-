"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Shield,
  Terminal,
  User,
} from "lucide-react";
import { login } from "@/lib/auth";

interface LoginInterfaceProps {
  onSuccess?: () => void;
  redirectTo?: string;
}

export function LoginInterface({
  onSuccess,
  redirectTo = "/desktop",
}: LoginInterfaceProps) {
  const router = useRouter();
  const [username, setUsername] = useState("investigator");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) {
      setError("Please enter your security passphrase.");
      return;
    }
    setError(null);
    setLoading(true);

    setTimeout(() => {
      const ok = login(password, username);
      if (ok) {
        setIsSuccess(true);
        setTimeout(() => {
          if (onSuccess) {
            onSuccess();
          }
          if (redirectTo) {
            router.push(redirectTo);
          }
        }, 300);
      } else {
        setError("Access Denied: Invalid security passphrase.");
        setPassword("");
        setLoading(false);
      }
    }, 150);
  };

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-mirage-bg p-4 text-mirage-ivory select-none font-sans">
      {/* Background ambient lighting */}
      <div className="pointer-events-none absolute inset-0 z-0 bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(75,131,242,0.15),rgba(255,255,255,0))]" />
      
      {/* Subtle grid backdrop */}
      <div 
        className="pointer-events-none absolute inset-0 z-0 opacity-15"
        style={{
          backgroundImage: `linear-gradient(#223048 1px, transparent 1px), linear-gradient(to right, #223048 1px, transparent 1px)`,
          backgroundSize: "32px 32px"
        }}
      />

      <div className="relative z-10 w-full max-w-md">
        {/* Terminal / OS Card */}
        <div className="overflow-hidden rounded-xl border border-mirage-border/80 bg-mirage-surface/95 shadow-2xl backdrop-blur-md">
          {/* Top Window Chrome */}
          <div className="flex h-10 items-center justify-between border-b border-mirage-border/70 bg-mirage-ink/80 px-4">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-mirage-border" />
              <span className="h-2.5 w-2.5 rounded-full bg-mirage-border" />
              <span className="h-2.5 w-2.5 rounded-full bg-mirage-border" />
              <span className="ml-2 font-mono text-[11px] uppercase tracking-wider text-mirage-muted">
                SECURE AUTH GATEWAY · V2.4
              </span>
            </div>
            <div className="flex items-center gap-1.5 font-mono text-[10px] text-mirage-accent">
              <Shield className="h-3 w-3" />
              <span>AIR-GAPPED</span>
            </div>
          </div>

          <div className="p-6 sm:p-8">
            {/* Header Brand */}
            <div className="mb-6 text-center">
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-mirage-border bg-mirage-bg/80 text-mirage-accent shadow-inner">
                {isSuccess ? (
                  <CheckCircle2 className="h-7 w-7 text-emerald-400 animate-bounce" />
                ) : (
                  <Lock className="h-7 w-7" />
                )}
              </div>
              <h1 className="text-xl font-bold tracking-tight text-mirage-ivory">
                MIRAGE Workstation
              </h1>
              <p className="mt-1 font-mono text-xs text-mirage-muted">
                Financial Intelligence &amp; Evidence OS
              </p>
            </div>

            {/* Classification banner */}
            <div className="mb-6 rounded border border-mirage-border bg-mirage-bg/70 px-3 py-2 text-center font-mono text-[11px] text-mirage-subtle">
              <span className="text-mirage-warning">RESTRICTED ACCESS</span> — AUTHORIZED INVESTIGATORS ONLY
            </div>

            {/* Error Notification */}
            {error && (
              <div
                role="alert"
                className="mb-5 flex items-center gap-2.5 rounded border border-mirage-critical/50 bg-mirage-critical/15 px-3.5 py-2.5 text-xs text-mirage-critical animate-shake"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Login Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="mirage-username"
                  className="mb-1.5 block font-mono text-xs text-mirage-muted"
                >
                  Operator ID
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-mirage-muted" />
                  <input
                    id="mirage-username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                    placeholder="investigator"
                    disabled={loading || isSuccess}
                    className="w-full rounded-md border border-mirage-border bg-mirage-bg py-2 pl-9 pr-3 text-xs text-mirage-ivory placeholder:text-mirage-subtle focus:border-mirage-accent focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="mirage-password"
                    className="block font-mono text-xs text-mirage-muted"
                  >
                    Security Passphrase
                  </label>
                  <button
                    type="button"
                    onClick={() => setPassword("hackween")}
                    className="font-mono text-[10px] text-mirage-subtle hover:text-mirage-accent transition-colors"
                    title="Click to fill default passphrase"
                  >
                    Passphrase: <code className="rounded bg-mirage-border/50 px-1 py-0.5 text-mirage-accent font-semibold">hackween</code>
                  </button>
                </div>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-mirage-muted" />
                  <input
                    id="mirage-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoFocus
                    placeholder="Enter security passphrase..."
                    disabled={loading || isSuccess}
                    className="w-full rounded-md border border-mirage-border bg-mirage-bg py-2 pl-9 pr-10 text-xs text-mirage-ivory placeholder:text-mirage-subtle focus:border-mirage-accent focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    tabIndex={-1}
                    className="absolute right-2.5 top-2.5 text-mirage-muted hover:text-mirage-ivory"
                    aria-label={showPassword ? "Hide passphrase" : "Show passphrase"}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || isSuccess}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-md bg-mirage-accent py-2.5 text-xs font-semibold text-white shadow-lg shadow-mirage-accent/20 transition-all hover:bg-mirage-accent/90 disabled:opacity-50 cursor-pointer"
              >
                {isSuccess ? (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    <span>ACCESS GRANTED · OPENING WORKSTATION...</span>
                  </>
                ) : loading ? (
                  <>
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    <span>VERIFYING CREDENTIALS...</span>
                  </>
                ) : (
                  <>
                    <Terminal className="h-4 w-4" />
                    <span>AUTHENTICATE &amp; ENTER</span>
                  </>
                )}
              </button>
            </form>

            {/* Footer telemetry */}
            <div className="mt-6 border-t border-mirage-border/50 pt-4 text-center font-mono text-[10px] text-mirage-subtle">
              <span>Station: </span>
              <span className="text-mirage-muted">127.0.0.1:3000 (Loopback)</span>
              <span className="mx-2">·</span>
              <span>Encrypted Session</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
