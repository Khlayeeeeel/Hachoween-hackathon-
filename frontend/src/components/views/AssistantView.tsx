"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  History,
  Mic,
  MicOff,
  Play,
  ShieldCheck,
  Square,
} from "lucide-react";
import type { DesktopAppId } from "@/lib/desktop/appRegistry";
import { useDesktopStore } from "@/lib/desktop/windowStore";
import { useMirageStore } from "@/lib/store";
import type {
  AuditEvent,
  PermissionDecision,
  VoiceIntent,
} from "@/types/contracts";

export function AssistantView() {
  const router = useRouter();
  const {
    selectedDocumentId,
    selectedInvestigationId,
    selectedFindingId,
    selectFinding,
  } = useMirageStore();
  const { openApp } = useDesktopStore();

  const [providerMode, setProviderMode] = useState<
    "gemini_cloud" | "local_whisper" | "text_fallback"
  >("text_fallback");
  const [voiceConfigured, setVoiceConfigured] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [geminiReply, setGeminiReply] = useState<string | null>(null);
  const [detectedLanguage, setDetectedLanguage] = useState<string | null>(null);
  const [suggestedIntent, setSuggestedIntent] = useState<string | null>(null);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const [parsedIntent, setParsedIntent] = useState<VoiceIntent | null>(null);
  const [permission, setPermission] = useState<PermissionDecision | null>(null);
  const [recording, setRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [transcribing, setTranscribing] = useState(false);
  const [processingSec, setProcessingSec] = useState(0);
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadStatusAndAudit = useCallback(async () => {
    try {
      const [stRes, audRes] = await Promise.all([
        fetch("/api/v1/assistant/status", { cache: "no-store" }),
        fetch("/api/v1/assistant/audit", { cache: "no-store" }),
      ]);
      if (stRes.ok) {
        const st = await stRes.json();
        setProviderMode(st.provider_mode ?? "text_fallback");
        setVoiceConfigured(
          Boolean(st.voice_configured ?? st.gemini_configured ?? st.whisper_configured)
        );
      }
      if (audRes.ok) {
        const aud = await audRes.json();
        setAuditEvents(aud.events ?? []);
      }
    } catch {
      // keep fallback state
    }
  }, []);

  useEffect(() => {
    loadStatusAndAudit();
  }, [loadStatusAndAudit]);

  useEffect(
    () => () => {
      if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
    },
    [audioPreviewUrl]
  );

  useEffect(() => {
    if (!transcribing) {
      setProcessingSec(0);
      return;
    }
    const processingTimer = window.setInterval(
      () => setProcessingSec((seconds) => seconds + 1),
      1000
    );
    return () => window.clearInterval(processingTimer);
  }, [transcribing]);

  const stopTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const handleStartRecording = async () => {
    setError(null);
    if (!voiceConfigured) {
      setError(
        "Gemini voice processing is not configured. Add the server-side API key or use typed input."
      );
      return;
    }
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setError(
        "Microphone capture API is unavailable in this browser context. Use the typed command input."
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMimeType = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4",
      ].find((type) => MediaRecorder.isTypeSupported(type));
      const rec = new MediaRecorder(
        stream,
        preferredMimeType ? { mimeType: preferredMimeType } : undefined
      );
      chunksRef.current = [];
      setGeminiReply(null);
      setDetectedLanguage(null);
      setSuggestedIntent(null);
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, {
          type: rec.mimeType || "audio/webm",
        });
        setAudioPreviewUrl((current) => {
          if (current) URL.revokeObjectURL(current);
          return URL.createObjectURL(blob);
        });
        setTranscribing(true);
        const controller = new AbortController();
        const requestTimeout = window.setTimeout(() => controller.abort(), 35_000);
        try {
          const form = new FormData();
          form.append("file", blob, "mirage-voice-command.webm");
          const res = await fetch("/api/v1/assistant/transcribe", {
            method: "POST",
            body: form,
            signal: controller.signal,
          });
          const data = await res.json();
          if (!res.ok) {
            throw new Error(
              data?.detail ?? data?.error?.message ?? "Voice processing unavailable."
            );
          }
          setTranscript(data.transcript ?? "");
          setGeminiReply(data.reply ?? null);
          setDetectedLanguage(data.language ?? null);
          setSuggestedIntent(data.suggested_intent ?? null);
        } catch (err) {
          setError(
            err instanceof DOMException && err.name === "AbortError"
              ? "Gemini did not respond within 35 seconds. Please retry or use typed input."
              : err instanceof Error
                ? err.message
                : "Gemini voice processing failed."
          );
        } finally {
          window.clearTimeout(requestTimeout);
          setTranscribing(false);
        }
      };
      rec.start();
      recorderRef.current = rec;
      setElapsedSec(0);
      setRecording(true);
      timerRef.current = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    } catch (err) {
      setError(
        err instanceof Error
          ? `Microphone permission denied or unavailable: ${err.message}`
          : "Microphone unavailable."
      );
    }
  };

  const handleStopRecording = () => {
    stopTimer();
    setRecording(false);
    recorderRef.current?.stop();
  };

  const handleParse = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResultMsg(null);
    try {
      const res = await fetch("/api/v1/assistant/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript,
          selected_document_id: selectedDocumentId,
          selected_investigation_id: selectedInvestigationId,
          selected_finding_id: selectedFindingId,
        }),
      });
      const data = await res.json();
      setParsedIntent(data.intent);
      setPermission(data.permission);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Intent parsing failed.");
    }
  };

  const handleExecute = async (confirmed: boolean, cancelled = false) => {
    if (!parsedIntent) return;
    setError(null);
    setResultMsg(null);
    try {
      const res = await fetch("/api/v1/assistant/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript,
          intent: parsedIntent.intent,
          arguments: parsedIntent.arguments,
          confirmed,
          cancelled,
        }),
      });
      const data = await res.json();
      await loadStatusAndAudit();

      if (data.status === "cancelled") {
        setResultMsg("Command cancelled and logged locally.");
        setParsedIntent(null);
        setPermission(null);
        return;
      }
      if (data.status === "rejected") {
        setError(data.reason ?? "Command rejected by allowlist.");
        return;
      }
      if (data.status === "failed") {
        setError(data.error ?? "Command failed.");
        return;
      }

      // Perform UI navigation for UI-scoped allowlisted intents
      const onDesktop =
        typeof window !== "undefined" &&
        window.location.pathname.startsWith("/desktop");

      if (parsedIntent.intent === "open_application") {
        const appId = parsedIntent.arguments.app_id as DesktopAppId;
        if (onDesktop) {
          openApp(appId);
        } else {
          const map: Record<string, string> = {
            documents: "/workspace/documents",
            knowledge: "/workspace/knowledge",
            investigations: "/workspace/investigations",
            assistant: "/workspace/assistant",
            system_monitor: "/workspace/settings/system",
            files: "/desktop?app=files",
            terminal: "/desktop?app=terminal",
            settings: "/desktop?app=settings",
          };
          router.push(map[appId] ?? "/workspace");
        }
        setResultMsg(`Opened ${appId}.`);
      } else if (parsedIntent.intent === "open_latest_investigation") {
        const invId = parsedIntent.arguments.investigation_id || "inv-hero-001";
        if (onDesktop) {
          openApp("investigations", { investigationId: invId });
        } else {
          router.push(`/workspace/investigations/${invId}`);
        }
        setResultMsg(`Opened investigation ${invId}.`);
      } else if (parsedIntent.intent === "show_selected_finding_evidence") {
        const invId = parsedIntent.arguments.investigation_id || "inv-hero-001";
        const fId = parsedIntent.arguments.finding_id;
        if (fId) selectFinding(fId);
        if (onDesktop) {
          openApp("investigations", { investigationId: invId });
        } else {
          router.push(`/workspace/investigations/${invId}`);
        }
        setResultMsg(`Focused evidence for finding ${fId}.`);
      } else if (parsedIntent.intent === "create_workspace_folder") {
        setResultMsg(
          `Created folder /workspace/${data.result?.created_path ?? parsedIntent.arguments.rel_path}.`
        );
      } else if (parsedIntent.intent === "search_workspace") {
        const matches: string[] = data.result?.matches ?? [];
        setResultMsg(
          matches.length > 0
            ? `Workspace matches: ${matches.join(", ")}`
            : "No matching files in restricted workspace."
        );
      } else if (parsedIntent.intent === "summarize_selected_document") {
        setResultMsg(
          `Summary (${data.result?.summary_mode ?? "extractive"}): ${data.result?.summary_text ?? "Updated."}`
        );
      } else {
        setResultMsg(`Executed ${parsedIntent.intent}.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Execution failed.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-mirage-border pb-4">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-semibold text-mirage-ivory">
            <Mic className="h-5 w-5 text-mirage-accent" aria-hidden="true" />
            Allowlisted Command Assistant
          </h1>
          <p className="mt-1 text-xs text-mirage-muted">
            Push-to-talk voice and typed command layer restricted to 7
            allowlisted product intents. Never executes arbitrary shell or PTY
            commands.
          </p>
        </div>

        <span
          className={`rounded border px-2.5 py-1 font-mono text-xs ${
            providerMode !== "text_fallback"
              ? "border-mirage-valid/50 bg-mirage-valid/15 text-mirage-valid"
              : "border-mirage-warning/50 bg-mirage-warning/15 text-mirage-warning"
          }`}
        >
          provider_mode={providerMode}
        </span>
      </div>

      {/* Privacy & Push-to-Talk Notice */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded border border-mirage-border bg-mirage-surface p-4 text-xs">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 font-semibold text-mirage-ivory">
            <ShieldCheck className="h-4 w-4 text-mirage-valid" aria-hidden="true" />
            Voice Processing &amp; Command Boundary
          </div>
          <p className="text-mirage-muted">
            {providerMode === "gemini_cloud"
              ? "After you stop recording, audio is sent to Google Gemini for transcription and intent suggestion. This is a bounded upload request, not live word-by-word streaming. MIRAGE does not persist the raw recording or execute the suggestion automatically."
              : providerMode === "local_whisper"
                ? "Audio is transcribed locally via whisper.cpp and temporary audio files are deleted after transcription."
                : "Voice processing is not configured; typed text fallback is active."}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!recording ? (
            <button
              type="button"
              onClick={handleStartRecording}
              disabled={transcribing}
              className="inline-flex items-center gap-1.5 rounded border border-mirage-border bg-mirage-bg px-3 py-2 text-xs font-medium text-mirage-ivory hover:border-mirage-accent disabled:opacity-50"
            >
              {voiceConfigured ? (
                <Mic className="h-3.5 w-3.5 text-mirage-accent" aria-hidden="true" />
              ) : (
                <MicOff className="h-3.5 w-3.5 text-mirage-warning" aria-hidden="true" />
              )}
              {transcribing ? `Processing with Gemini (${processingSec}s)` : "Push to Talk"}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleStopRecording}
              className="inline-flex items-center gap-1.5 rounded bg-mirage-critical px-3 py-2 text-xs font-semibold text-white"
            >
              <Square className="h-3.5 w-3.5" aria-hidden="true" />
              Stop ({elapsedSec}s)
            </button>
          )}
        </div>
      </div>

      {(audioPreviewUrl || geminiReply) && (
        <section className="rounded border border-mirage-accent/40 bg-mirage-accent/10 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-mirage-accent">
                Gemini voice result
              </div>
              <div className="mt-1 text-[11px] text-mirage-muted">
                {detectedLanguage ? `Language: ${detectedLanguage}` : "Recorded audio preview"}
                {suggestedIntent ? ` · Suggested intent: ${suggestedIntent}` : ""}
              </div>
            </div>
            {audioPreviewUrl && (
              <audio
                controls
                preload="metadata"
                src={audioPreviewUrl}
                aria-label="Recorded voice command preview"
                className="h-8 max-w-full"
              />
            )}
          </div>
          {geminiReply && (
            <p className="mt-3 text-sm leading-6 text-mirage-ivory" aria-live="polite">
              {geminiReply}
            </p>
          )}
          <p className="mt-2 text-[11px] text-mirage-warning">
            This is a suggestion only. Review the editable transcript and permission preview before execution.
          </p>
        </section>
      )}

      {/* Editable Transcript / Text Fallback Command Form */}
      <section className="rounded border border-mirage-border bg-mirage-surface p-5 space-y-4">
        <form onSubmit={handleParse} className="space-y-3">
          <label className="block text-xs">
            <span className="font-semibold text-mirage-ivory">
              Command / Editable Transcript (Text Fallback)
            </span>
            <input
              type="text"
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder='e.g. "open documents", "create folder DemoCase", "search DemoCase", "open latest investigation"'
              className="mt-1.5 w-full rounded border border-mirage-border bg-mirage-bg px-3 py-2 text-xs text-mirage-ivory placeholder:text-mirage-muted"
            />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={!transcript.trim()}
              className="rounded bg-mirage-accent px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              Preview Intent &amp; Scope
            </button>
            <span className="text-[11px] text-mirage-muted">
              Allowlisted: open_application, create_workspace_folder,
              open_workspace_path, search_workspace, summarize_selected_document,
              show_selected_finding_evidence, open_latest_investigation
            </span>
          </div>
        </form>

        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded border border-mirage-critical/50 bg-mirage-critical/15 px-3 py-2.5 text-xs text-mirage-critical"
          >
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {resultMsg && (
          <div
            role="status"
            className="flex items-center gap-2 rounded border border-mirage-valid/50 bg-mirage-valid/15 px-3 py-2.5 text-xs text-mirage-valid"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{resultMsg}</span>
          </div>
        )}

        {parsedIntent && permission && (
          <div className="rounded border border-mirage-border bg-mirage-bg p-4 text-xs space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono font-semibold text-mirage-accent">
                intent={parsedIntent.intent}
              </span>
              <span className="font-mono text-mirage-warning">
                permission={permission.decision}
              </span>
            </div>
            <p className="text-mirage-ivory">{parsedIntent.preview_summary}</p>
            <div className="font-mono text-[11px] text-mirage-muted">
              arguments={JSON.stringify(parsedIntent.arguments)}
              {permission.scope_path ? ` · scope=${permission.scope_path}` : ""}
            </div>
            <div className="flex gap-2 pt-1">
              {permission.decision !== "deny" && (
                <button
                  type="button"
                  onClick={() => handleExecute(true, false)}
                  className="inline-flex items-center gap-1 rounded bg-mirage-valid px-3 py-1.5 font-semibold text-mirage-bg"
                >
                  <Play className="h-3 w-3" aria-hidden="true" />
                  {permission.decision === "require_confirmation"
                    ? "Confirm & Execute"
                    : "Execute"}
                </button>
              )}
              <button
                type="button"
                onClick={() => handleExecute(false, true)}
                className="rounded border border-mirage-border px-3 py-1.5 text-mirage-muted hover:text-mirage-ivory"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Local Audit History */}
      <section className="rounded border border-mirage-border bg-mirage-surface p-4">
        <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-mirage-muted">
          <History className="h-4 w-4 text-mirage-accent" aria-hidden="true" />
          Recent Local Command Audit Events ({auditEvents.length})
        </h2>
        <div className="mt-3 space-y-1.5 text-xs">
          {auditEvents.length === 0 ? (
            <p className="text-mirage-muted">No command events recorded yet.</p>
          ) : (
            auditEvents.slice(0, 8).map((ev) => (
              <div
                key={ev.event_id}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-mirage-border bg-mirage-bg px-3 py-2 font-mono text-[11px]"
              >
                <span className="text-mirage-ivory">{ev.action}</span>
                <span className="text-mirage-muted">{ev.provider_mode}</span>
                <span
                  className={
                    ev.outcome === "success"
                      ? "text-mirage-valid"
                      : ev.outcome === "rejected" || ev.outcome === "failed"
                        ? "text-mirage-critical"
                        : "text-mirage-warning"
                  }
                >
                  {ev.outcome}
                </span>
                <span className="text-mirage-muted">
                  {ev.timestamp.slice(0, 19).replace("T", " ")}
                </span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
