"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Ban,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  History,
  Loader2,
  Search,
  Shield,
  ShieldOff,
  UserCheck,
  UserMinus,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SaveProgressButton } from "@/components/ui/save-progress-button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  role: string | null;
  banned: boolean | null;
  banReason: string | null;
  emailVerified: boolean;
  twoFactorEnabled: boolean | null;
  createdAt: string;
  subStatus: "inactive" | "active" | "cancelled" | "expired" | "refunded" | null;
  subStartsAt: string | null;
  subExpiresAt: string | null;
  subSource: "payment" | "manual" | null;
  subPlanCode: string | null;
  subProvider: string | null;
}

export interface AuditLogRow {
  id: string;
  targetUserId: string;
  targetEmail: string;
  actorLabel: string;
  action: string;
  oldValue: string;
  newValue: string;
  note: string | null;
  createdAt: string;
}

function toDateInputValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

function formatDateShort(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatSnapshot(jsonStr: string): string {
  try {
    const obj = JSON.parse(jsonStr) as Record<string, unknown>;
    const parts: string[] = [];
    if (obj.role) parts.push(`role:${String(obj.role)}`);
    if (obj.status) parts.push(`status:${String(obj.status)}`);
    if (obj.source) parts.push(`src:${String(obj.source)}`);
    if (obj.expiresAt) parts.push(`exp:${formatDateShort(String(obj.expiresAt))}`);
    return parts.join(" · ") || jsonStr;
  } catch {
    return jsonStr;
  }
}

const PAGE_SIZE = 50;

export function UsersManager({
  initialUsers,
  initialTotal,
  initialAuditLogs,
  currentAdminId,
}: {
  initialUsers: AdminUserRow[];
  initialTotal?: number;
  initialAuditLogs: AuditLogRow[];
  currentAdminId: string;
}) {
  const [users, setUsers] = useState<AdminUserRow[]>(initialUsers);
  const [total, setTotal] = useState<number>(initialTotal ?? initialUsers.length);
  const [page, setPage] = useState<number>(1);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [loadingList, setLoadingList] = useState<boolean>(false);
  const isFirstRender = useRef(true);
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>(initialAuditLogs);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editStart, setEditStart] = useState("");
  const [editExpiry, setEditExpiry] = useState("");
  const [editNote, setEditNote] = useState("");
  const [savedEditId, setSavedEditId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const fetchUsers = useCallback(async (q: string, targetPage: number) => {
    setLoadingList(true);
    try {
      const params = new URLSearchParams({
        page: String(targetPage),
        limit: String(PAGE_SIZE),
      });
      if (q.trim()) params.set("q", q.trim());
      const res = await fetch(`/api/admin/users?${params.toString()}`);
      if (!res.ok) return;
      const json = await res.json();
      setUsers(json.users ?? []);
      setTotal(typeof json.total === "number" ? json.total : (json.users ?? []).length);
      if (Array.isArray(json.auditLogs)) setAuditLogs(json.auditLogs);
      setNowMs(Date.now());
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    const timer = setTimeout(() => {
      void fetchUsers(searchQuery, page);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery, page, fetchUsers]);

  function openDateEditor(u: AdminUserRow) {
    const todayIso = new Date().toISOString().slice(0, 10);
    const in30DaysIso = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);

    setEditingId(u.id);
    setEditStart(toDateInputValue(u.subStartsAt) || todayIso);
    setEditExpiry(toDateInputValue(u.subExpiresAt) || in30DaysIso);
    setEditNote("");
    setSavedEditId(null);
  }

  async function patchUser(
    id: string,
    payload: Record<string, unknown>,
    successLabel: string
  ) {
    setBusyId(id);
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      const res = await fetch(`/api/admin/users/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? "Failed to update user.");
        return false;
      }

      if (json.user) {
        setNowMs(Date.now());
        setUsers((prev) =>
          prev.map((u) => (u.id === id ? { ...u, ...json.user } : u))
        );
      }
      if (json.auditLog) {
        setAuditLogs((prev) => [
          {
            ...json.auditLog,
            targetEmail: json.auditLog.targetEmail ?? id,
          },
          ...prev,
        ]);
      }
      setStatusMsg(successLabel);
      return true;
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveDates(u: AdminUserRow) {
    if (!editStart || !editExpiry) {
      setErrorMsg("Both start date and expiry date are required.");
      return;
    }

    const startsAt = new Date(`${editStart}T00:00:00.000Z`).toISOString();
    const expiresAt = new Date(`${editExpiry}T23:59:59.000Z`).toISOString();

    const ok = await patchUser(
      u.id,
      {
        membershipAction: "edit_dates",
        startsAt,
        expiresAt,
        note: editNote.trim() || undefined,
      },
      `Updated membership dates for ${u.email}.`
    );

    if (ok) {
      setSavedEditId(u.id);
      setTimeout(() => {
        setEditingId((curr) => (curr === u.id ? null : curr));
        setSavedEditId(null);
      }, 650);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Users ({total})</CardTitle>
              <CardDescription>
                One-click Member grants 30 days starting today (editable). Visitor
                ends access immediately while keeping training history.
              </CardDescription>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search name or email..."
                className="pl-8"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {errorMsg && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{errorMsg}</AlertDescription>
            </Alert>
          )}
          {statusMsg && (
            <Alert>
              <CheckCircle2 className="h-4 w-4" />
              <AlertDescription>{statusMsg}</AlertDescription>
            </Alert>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b text-muted-foreground">
                  <th className="py-2 pr-4 font-medium">User</th>
                  <th className="py-2 pr-4 font-medium">Role</th>
                  <th className="py-2 pr-4 font-medium">Start Date</th>
                  <th className="py-2 pr-4 font-medium">Expiry Date</th>
                  <th className="py-2 pr-4 font-medium">Source</th>
                  <th className="py-2 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-6 text-center text-muted-foreground"
                    >
                      No users found.
                    </td>
                  </tr>
                ) : (
                  users.map((u) => {
                    const isSelf = u.id === currentAdminId;
                    const roleTokens = (u.role ?? "")
                      .split(",")
                      .map((r) => r.trim().toLowerCase());
                    const isAdmin = roleTokens.includes("admin");
                    const isTrainer = roleTokens.includes("trainer");
                    const isActiveMember =
                      (u.subStatus === "active" || u.subStatus === "cancelled") &&
                      u.subExpiresAt !== null &&
                      new Date(u.subExpiresAt).getTime() > nowMs;
                    const displayRole = isAdmin
                      ? "admin"
                      : isTrainer
                      ? "trainer"
                      : isActiveMember
                      ? "member"
                      : "visitor";
                    const isEditing = editingId === u.id;

                    return (
                      <tr
                        key={u.id}
                        className="border-b align-top last:border-b-0"
                      >
                        <td className="py-3 pr-4">
                          <div className="font-medium text-foreground">
                            {u.name}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {u.email}
                          </div>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {u.emailVerified && (
                              <span className="inline-flex rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-800">
                                Verified
                              </span>
                            )}
                            {u.twoFactorEnabled && (
                              <span className="inline-flex rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-medium text-sky-800">
                                MFA
                              </span>
                            )}
                            {u.banned && (
                              <span className="inline-flex rounded bg-[#fdecea] px-1.5 py-0.5 text-[10px] font-semibold text-[#8f1d14]">
                                Banned
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={
                              displayRole === "admin"
                                ? "inline-flex items-center rounded-full bg-[var(--brand-primary)] px-2.5 py-0.5 text-xs font-semibold text-white"
                                : displayRole === "trainer"
                                ? "inline-flex items-center rounded-full bg-[var(--brand-highlight)] px-2.5 py-0.5 text-xs font-semibold text-[#111111]"
                                : displayRole === "member"
                                ? "inline-flex items-center rounded-full bg-[var(--brand-secondary)] px-2.5 py-0.5 text-xs font-semibold text-[#111111]"
                                : "inline-flex items-center rounded-full bg-[var(--brand-secondary-light)] px-2.5 py-0.5 text-xs font-semibold text-[#111111]"
                            }
                          >
                            {displayRole}
                          </span>
                        </td>
                        <td className="stat-num py-3 pr-4 whitespace-nowrap text-muted-foreground">
                          {formatDateShort(u.subStartsAt)}
                        </td>
                        <td className="stat-num py-3 pr-4 whitespace-nowrap text-muted-foreground">
                          {formatDateShort(u.subExpiresAt)}
                        </td>
                        <td className="py-3 pr-4">
                          <span className="text-xs font-medium capitalize text-muted-foreground">
                            {u.subSource ?? "—"}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <div className="flex flex-wrap justify-end gap-1.5">
                            {isActiveMember ? (
                              <Button
                                size="xs"
                                variant="secondary"
                                disabled={busyId === u.id || isSelf}
                                onClick={() =>
                                  patchUser(
                                    u.id,
                                    { membershipAction: "make_visitor" },
                                    `Converted ${u.email} to visitor (access ended immediately).`
                                  )
                                }
                              >
                                <UserMinus className="h-3.5 w-3.5" />
                                Make Visitor
                              </Button>
                            ) : (
                              <Button
                                size="xs"
                                variant="default"
                                disabled={busyId === u.id}
                                onClick={() =>
                                  patchUser(
                                    u.id,
                                    { membershipAction: "make_member" },
                                    `Granted 30-day membership to ${u.email}.`
                                  )
                                }
                              >
                                <UserCheck className="h-3.5 w-3.5" />
                                Make Member (30d)
                              </Button>
                            )}

                            <Button
                              size="xs"
                              variant="outline"
                              disabled={busyId === u.id}
                              onClick={() =>
                                isEditing
                                  ? setEditingId(null)
                                  : openDateEditor(u)
                              }
                            >
                              <CalendarClock className="h-3.5 w-3.5" />
                              {isEditing ? "Close" : "Edit dates"}
                            </Button>

                            {!isAdmin && (
                              <Button
                                size="xs"
                                variant="outline"
                                disabled={busyId === u.id || isSelf}
                                onClick={() =>
                                  patchUser(
                                    u.id,
                                    {
                                      role: isTrainer
                                        ? isActiveMember
                                          ? "member"
                                          : "visitor"
                                        : "trainer",
                                    },
                                    isTrainer
                                      ? `Revoked trainer role for ${u.email}.`
                                      : `Promoted ${u.email} to trainer.`
                                  )
                                }
                              >
                                <Dumbbell className="h-3.5 w-3.5" />
                                {isTrainer ? "Revoke Trainer" : "Make Trainer"}
                              </Button>
                            )}

                            <Button
                              size="xs"
                              variant="earth"
                              disabled={busyId === u.id || (isSelf && isAdmin)}
                              onClick={() =>
                                patchUser(
                                  u.id,
                                  { role: isAdmin ? "visitor" : "admin" },
                                  `Updated admin role for ${u.email}.`
                                )
                              }
                            >
                              {isAdmin ? (
                                <>
                                  <ShieldOff className="h-3.5 w-3.5" />
                                  Revoke Admin
                                </>
                              ) : (
                                <>
                                  <Shield className="h-3.5 w-3.5" />
                                  Make Admin
                                </>
                              )}
                            </Button>

                            <Button
                              size="xs"
                              variant={u.banned ? "slate" : "destructive"}
                              disabled={busyId === u.id || isSelf}
                              onClick={() =>
                                patchUser(
                                  u.id,
                                  { banned: !u.banned },
                                  `${u.banned ? "Unbanned" : "Banned"} ${u.email}.`
                                )
                              }
                            >
                              <Ban className="h-3.5 w-3.5" />
                              {u.banned ? "Unban" : "Ban"}
                            </Button>
                          </div>

                          {isEditing && (
                            <div className="mt-3 rounded-lg border border-[var(--brand-sand)] bg-[var(--brand-surface)] p-3 text-left">
                              <div className="grid gap-3 sm:grid-cols-3">
                                <div className="space-y-1">
                                  <Label
                                    htmlFor={`start-${u.id}`}
                                    className="text-xs"
                                  >
                                    Start Date
                                  </Label>
                                  <Input
                                    id={`start-${u.id}`}
                                    type="date"
                                    value={editStart}
                                    onChange={(e) =>
                                      setEditStart(e.target.value)
                                    }
                                    className="h-8 bg-card text-xs"
                                  />
                                </div>
                                <div className="space-y-1">
                                  <Label
                                    htmlFor={`exp-${u.id}`}
                                    className="text-xs"
                                  >
                                    Expiry Date
                                  </Label>
                                  <Input
                                    id={`exp-${u.id}`}
                                    type="date"
                                    value={editExpiry}
                                    onChange={(e) =>
                                      setEditExpiry(e.target.value)
                                    }
                                    className="h-8 bg-card text-xs"
                                  />
                                </div>
                                <div className="space-y-1">
                                  <Label
                                    htmlFor={`note-${u.id}`}
                                    className="text-xs"
                                  >
                                    Audit Note
                                  </Label>
                                  <Input
                                    id={`note-${u.id}`}
                                    placeholder="e.g. Complimentary month"
                                    value={editNote}
                                    onChange={(e) =>
                                      setEditNote(e.target.value)
                                    }
                                    className="h-8 bg-card text-xs"
                                  />
                                </div>
                              </div>
                              <div className="mt-3 flex justify-end gap-2">
                                <Button
                                  size="xs"
                                  variant="ghost"
                                  onClick={() => setEditingId(null)}
                                >
                                  Cancel
                                </Button>
                                <SaveProgressButton
                                  size="xs"
                                  variant="default"
                                  saving={busyId === u.id}
                                  saved={savedEditId === u.id}
                                  idleLabel="Save dates"
                                  savingLabel="Saving..."
                                  savedLabel="Saved"
                                  onClick={() => handleSaveDates(u)}
                                />
                              </div>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t pt-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              {loadingList && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Page {page} of {totalPages} · {total} total
            </span>
            <div className="flex items-center gap-2">
              <Button
                size="xs"
                variant="outline"
                disabled={page <= 1 || loadingList}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </Button>
              <Button
                size="xs"
                variant="outline"
                disabled={page >= totalPages || loadingList}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            <History className="h-5 w-5 text-[var(--brand-earth)]" />
            Membership &amp; Role Audit Log ({auditLogs.length})
          </CardTitle>
          <CardDescription>
            Every manual override, webhook activation, renewal, refund, and
            automatic expiry is recorded here.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b text-muted-foreground">
                  <th className="py-2 pr-3 font-medium">When</th>
                  <th className="py-2 pr-3 font-medium">Actor</th>
                  <th className="py-2 pr-3 font-medium">User</th>
                  <th className="py-2 pr-3 font-medium">Action</th>
                  <th className="py-2 pr-3 font-medium">Old Value</th>
                  <th className="py-2 font-medium">New Value</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-6 text-center text-muted-foreground"
                    >
                      No membership changes logged yet.
                    </td>
                  </tr>
                ) : (
                  auditLogs.map((log) => (
                    <tr key={log.id} className="border-b last:border-b-0">
                      <td className="py-2.5 pr-3 whitespace-nowrap text-muted-foreground">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                      <td className="py-2.5 pr-3 font-medium">
                        {log.actorLabel}
                      </td>
                      <td className="py-2.5 pr-3 text-muted-foreground">
                        {log.targetEmail}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className="rounded bg-[var(--brand-slate-soft)] px-1.5 py-0.5 font-mono text-[11px] text-[#111111]">
                          {log.action}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-muted-foreground">
                        {formatSnapshot(log.oldValue)}
                      </td>
                      <td className="py-2.5 text-foreground">
                        <div>{formatSnapshot(log.newValue)}</div>
                        {log.note && (
                          <div className="mt-0.5 text-[11px] text-muted-foreground">
                            {log.note}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
