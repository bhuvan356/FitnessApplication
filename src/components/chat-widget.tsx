"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { sanitizeInputLive } from "@/lib/sanitize";
import {
  ChevronLeft,
  Loader2,
  MessageCircle,
  Send,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface ChatThread {
  linkId: string;
  trainerId: string;
  clientId: string;
  partnerId: string;
  partnerName: string;
  partnerEmail: string;
  partnerRole: "trainer" | "client";
  unreadCount: number;
  lastMessageBody: string | null;
  lastMessageAt: string | null;
}

interface ChatMessage {
  id: string;
  senderUserId: string;
  body: string;
  readAt: string | null;
  createdAt: string;
}

function formatMessageTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function ChatWidget() {
  const [authenticated, setAuthenticated] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [selectedThread, setSelectedThread] = useState<ChatThread | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);

  const fetchThreads = useCallback(async () => {
    try {
      const res = await fetch("/api/messages/threads");
      if (res.status === 401) {
        setAuthenticated(false);
        setThreads([]);
        setSelectedThread(null);
        return;
      }
      if (!res.ok) return;
      const json = (await res.json()) as {
        currentUserId: string;
        threads: ChatThread[];
      };
      setAuthenticated(true);
      setCurrentUserId(json.currentUserId);
      setThreads(json.threads);

      // Auto-select the only thread (typical client with 1 assigned trainer)
      setSelectedThread((prev) => {
        if (prev) {
          const updated = json.threads.find((t) => t.linkId === prev.linkId);
          return updated ?? null;
        }
        if (json.threads.length === 1) {
          return json.threads[0];
        }
        return null;
      });
    } catch {
      // Ignore transient network errors during background polling
    }
  }, []);

  const fetchMessages = useCallback(
    async (thread: ChatThread, showSpinner: boolean) => {
      if (showSpinner) setLoadingMessages(true);
      try {
        const res = await fetch(
          `/api/messages?trainerId=${encodeURIComponent(
            thread.trainerId
          )}&clientId=${encodeURIComponent(thread.clientId)}`
        );
        if (!res.ok) return;
        const json = (await res.json()) as {
          currentUserId: string;
          messages: ChatMessage[];
        };
        setMessages(json.messages);
        // Clear unread count locally for this opened thread
        setThreads((prev) =>
          prev.map((t) =>
            t.linkId === thread.linkId ? { ...t, unreadCount: 0 } : t
          )
        );
      } finally {
        if (showSpinner) setLoadingMessages(false);
      }
    },
    []
  );

  // Initial load + visibility-aware periodic polling for unread badge
  useEffect(() => {
    let active = true;
    const isVisible = () =>
      typeof document === "undefined" || document.visibilityState === "visible";

    const load = () => {
      if (active && isVisible()) void fetchThreads();
    };
    const timer = setTimeout(load, 250);
    const interval = setInterval(load, open ? 10_000 : 45_000);

    const handleVisibility = () => {
      if (active && isVisible()) void fetchThreads();
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      active = false;
      clearTimeout(timer);
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [fetchThreads, open]);

  // Poll active conversation only when drawer is open and tab is visible
  useEffect(() => {
    if (!open || !selectedThread) return;
    let active = true;
    const isVisible = () =>
      typeof document === "undefined" || document.visibilityState === "visible";

    const loadInitial = setTimeout(() => {
      if (active && isVisible()) void fetchMessages(selectedThread, true);
    }, 0);
    const interval = setInterval(() => {
      if (active && isVisible()) void fetchMessages(selectedThread, false);
    }, 6_000);

    const handleVisibility = () => {
      if (active && isVisible()) void fetchMessages(selectedThread, false);
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      active = false;
      clearTimeout(loadInitial);
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [open, selectedThread, fetchMessages]);

  // Auto-scroll to latest message
  useEffect(() => {
    if (open && selectedThread) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages.length, open, selectedThread]);

  async function handleSend(e?: React.FormEvent) {
    e?.preventDefault();
    if (!selectedThread || !draft.trim() || sending) return;

    setSending(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          trainerId: selectedThread.trainerId,
          clientId: selectedThread.clientId,
          body: draft.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? "Could not send message.");
        return;
      }
      setMessages((prev) => [...prev, json.message as ChatMessage]);
      setDraft("");
      setThreads((prev) =>
        prev.map((t) =>
          t.linkId === selectedThread.linkId
            ? {
                ...t,
                lastMessageBody: json.message.body,
                lastMessageAt: json.message.createdAt,
              }
            : t
        )
      );
    } catch {
      setErrorMsg("Network error sending message.");
    } finally {
      setSending(false);
    }
  }

  if (!authenticated) return null;

  const totalUnread = threads.reduce((acc, t) => acc + t.unreadCount, 0);

  return (
    <div className="fixed right-5 bottom-5 z-50 flex flex-col items-end">
      {open && (
        <div className="mb-3 flex h-[460px] w-[340px] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-2xl border border-[var(--brand-secondary)] bg-card shadow-xl">
          {/* Header */}
          <div className="flex items-center justify-between border-b bg-[var(--brand-primary)] px-4 py-3 text-white">
            <div className="flex min-w-0 items-center gap-2">
              {selectedThread && threads.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedThread(null);
                    setMessages([]);
                    setErrorMsg(null);
                  }}
                  className="rounded-full p-1 hover:bg-white/15"
                  aria-label="Back to conversations"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">
                  {selectedThread ? selectedThread.partnerName : "Messages"}
                </p>
                <p className="truncate text-[11px] text-white/85">
                  {selectedThread
                    ? selectedThread.partnerRole === "trainer"
                      ? "Your Trainer"
                      : "Active Client"
                    : `${threads.length} active conversation${
                        threads.length === 1 ? "" : "s"
                      }`}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-full p-1 hover:bg-white/15"
              aria-label="Close messages"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Body */}
          {threads.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center p-6 text-center text-sm text-muted-foreground">
              <MessageCircle className="mb-2 h-8 w-8 opacity-40" />
              <p className="font-medium text-foreground">No active chats yet</p>
              <p className="mt-1 text-xs">
                Once a trainer–client invite is accepted on the Profile page,
                your direct chat will appear here.
              </p>
            </div>
          ) : !selectedThread ? (
            <div className="flex-1 divide-y overflow-y-auto">
              {threads.map((t) => (
                <button
                  key={t.linkId}
                  type="button"
                  onClick={() => {
                    setSelectedThread(t);
                    setErrorMsg(null);
                  }}
                  className="flex w-full items-start justify-between gap-2 p-3.5 text-left transition hover:bg-muted/50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {t.partnerName}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {t.lastMessageBody ?? "Start a conversation..."}
                    </p>
                  </div>
                  {t.unreadCount > 0 && (
                    <span className="stat-num shrink-0 rounded-full bg-[var(--brand-highlight)] px-2 py-0.5 text-[11px] font-semibold text-[#111111]">
                      {t.unreadCount}
                    </span>
                  )}
                </button>
              ))}
            </div>
          ) : (
            <>
              <div className="flex-1 space-y-2.5 overflow-y-auto bg-[var(--brand-surface)] p-3">
                {loadingMessages ? (
                  <div className="flex h-full items-center justify-center">
                    <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                  </div>
                ) : messages.length === 0 ? (
                  <p className="py-10 text-center text-xs text-muted-foreground">
                    Say hello to {selectedThread.partnerName}. Messages stay
                    private between you two.
                  </p>
                ) : (
                  messages.map((m) => {
                    const isMine = m.senderUserId === currentUserId;
                    return (
                      <div
                        key={m.id}
                        className={`flex ${
                          isMine ? "justify-end" : "justify-start"
                        }`}
                      >
                        <div
                          className={`max-w-[82%] rounded-2xl px-3 py-2 text-xs leading-relaxed shadow-xs ${
                            isMine
                              ? "rounded-br-sm bg-[var(--brand-primary)] text-white"
                              : "rounded-bl-sm border bg-card text-foreground"
                          }`}
                        >
                          <p className="whitespace-pre-wrap break-words">
                            {m.body}
                          </p>
                          <p
                            className={`stat-num mt-1 text-[10px] ${
                              isMine
                                ? "text-white/80 text-right"
                                : "text-muted-foreground"
                            }`}
                          >
                            {formatMessageTime(m.createdAt)}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              {errorMsg && (
                <div className="border-t bg-destructive/10 px-3 py-1.5 text-[11px] text-destructive">
                  {errorMsg}
                </div>
              )}

              <form
                onSubmit={handleSend}
                className="flex items-end gap-2 border-t bg-card p-2.5"
              >
                <textarea
                  rows={1}
                  maxLength={1000}
                  value={draft}
                  onChange={(e) =>
                    setDraft(sanitizeInputLive(e.target.value, { multiline: true }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void handleSend();
                    }
                  }}
                  placeholder={`Message ${selectedThread.partnerName}...`}
                  className="max-h-24 flex-1 resize-none rounded-lg border bg-background px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
                />
                <Button
                  type="submit"
                  size="sm"
                  disabled={sending || !draft.trim()}
                  aria-label="Send message"
                >
                  {sending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </Button>
              </form>
            </>
          )}
        </div>
      )}

      {/* Floating Bottom-Right Trigger Button */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={open ? "Close messages" : "Open messages"}
        className="relative flex h-14 w-14 items-center justify-center rounded-full bg-[var(--brand-primary)] text-white shadow-lg transition hover:bg-[var(--brand-primary-hover)] hover:scale-105 focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)] focus:ring-offset-2"
      >
        {open ? (
          <X className="h-6 w-6" />
        ) : (
          <MessageCircle className="h-6 w-6" />
        )}
        {!open && totalUnread > 0 && (
          <span className="stat-num absolute -top-1 -right-1 flex h-6 min-w-6 items-center justify-center rounded-full bg-[var(--brand-highlight)] px-1.5 text-xs font-bold text-[#111111] shadow">
            {totalUnread > 99 ? "99+" : totalUnread}
          </span>
        )}
      </button>
    </div>
  );
}
