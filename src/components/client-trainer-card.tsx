"use client";

import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  UserCheck,
  UserX,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export interface ClientTrainerLink {
  linkId: string;
  trainerId: string;
  trainerName: string;
  trainerEmail: string;
  status: "active" | "pending";
  shareMedicalNotes: boolean;
  shareMedicalNotesUpdatedAt: string | null;
  invitedAt: string;
  acceptedAt: string | null;
}

export function ClientTrainerCard({
  initialLinks,
}: {
  initialLinks: ClientTrainerLink[];
}) {
  const [links, setLinks] = useState<ClientTrainerLink[]>(initialLinks);
  // Per-invite explicit Yes/No selection (undefined until client chooses)
  const [medicalChoiceByLink, setMedicalChoiceByLink] = useState<
    Record<string, "yes" | "no" | undefined>
  >({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  async function handleAccept(link: ClientTrainerLink) {
    const choice = medicalChoiceByLink[link.linkId];
    if (choice !== "yes" && choice !== "no") {
      setErrorMsg(
        "Please select Yes or No for sharing your medical notes before accepting."
      );
      return;
    }

    setBusyId(link.linkId);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const shareMedicalNotes = choice === "yes";
      const res = await fetch("/api/client/trainer", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          linkId: link.linkId,
          action: "accept",
          shareMedicalNotes,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? "Failed to accept invite.");
        return;
      }

      setLinks((prev) =>
        prev.map((l) =>
          l.linkId === link.linkId
            ? {
                ...l,
                status: "active",
                shareMedicalNotes,
                acceptedAt: new Date().toISOString(),
              }
            : l
        )
      );
      setStatusMsg(
        `Connected with trainer ${link.trainerName}. Medical notes sharing is set to ${
          shareMedicalNotes ? "Yes" : "No"
        } (you can change this anytime).`
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeclineOrRevoke(
    link: ClientTrainerLink,
    action: "decline" | "revoke"
  ) {
    setBusyId(link.linkId);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/client/trainer", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ linkId: link.linkId, action }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? "Failed to update trainer relationship.");
        return;
      }
      setLinks((prev) => prev.filter((l) => l.linkId !== link.linkId));
      setStatusMsg(
        action === "decline"
          ? `Declined coaching invite from ${link.trainerName}.`
          : `Disconnected from trainer ${link.trainerName}.`
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleMedicalNotes(
    link: ClientTrainerLink,
    nextValue: boolean
  ) {
    if (link.shareMedicalNotes === nextValue) return;
    setBusyId(link.linkId);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/client/trainer", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          linkId: link.linkId,
          action: "toggle_medical_notes",
          shareMedicalNotes: nextValue,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? "Failed to update medical notes preference.");
        return;
      }
      setLinks((prev) =>
        prev.map((l) =>
          l.linkId === link.linkId
            ? {
                ...l,
                shareMedicalNotes: nextValue,
                shareMedicalNotesUpdatedAt:
                  json.shareMedicalNotesUpdatedAt ?? new Date().toISOString(),
              }
            : l
        )
      );
      setStatusMsg(
        nextValue
          ? `Medical notes are now visible to ${link.trainerName}.`
          : `Medical notes are now hidden from ${link.trainerName}.`
      );
    } finally {
      setBusyId(null);
    }
  }

  const pendingLinks = links.filter((l) => l.status === "pending");
  const activeLinks = links.filter((l) => l.status === "active");

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <UserCheck className="h-5 w-5 text-primary" />
          Trainer &amp; Privacy Controls
        </CardTitle>
        <CardDescription>
          Review coaching invites and control whether your assigned trainer can
          view your medical notes.
        </CardDescription>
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

        {pendingLinks.length > 0 && (
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Pending Trainer Invites
            </p>
            {pendingLinks.map((link) => {
              const choice = medicalChoiceByLink[link.linkId];
              return (
                <div
                  key={link.linkId}
                  className="space-y-3 rounded-lg border border-[var(--brand-primary)]/50 bg-[var(--brand-surface)] p-4"
                >
                  <div>
                    <p className="font-medium text-foreground">
                      {link.trainerName} invited you to coaching
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {link.trainerEmail} · Accepting grants them access to your
                      workouts, diet logs, and progress graphs.
                    </p>
                  </div>

                  {/* Explicit unselected Yes / No choice for medical notes */}
                  <div className="space-y-2 rounded-md border bg-card p-3">
                    <p className="flex items-center gap-1.5 text-xs font-medium">
                      <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                      Can {link.trainerName} view your medical notes? (You can
                      change this anytime)
                    </p>
                    <div className="flex gap-4 text-sm">
                      <label className="flex cursor-pointer items-center gap-2">
                        <input
                          type="radio"
                          name={`med-${link.linkId}`}
                          value="yes"
                          checked={choice === "yes"}
                          onChange={() =>
                            setMedicalChoiceByLink((prev) => ({
                              ...prev,
                              [link.linkId]: "yes",
                            }))
                          }
                        />
                        Yes, share medical notes
                      </label>
                      <label className="flex cursor-pointer items-center gap-2">
                        <input
                          type="radio"
                          name={`med-${link.linkId}`}
                          value="no"
                          checked={choice === "no"}
                          onChange={() =>
                            setMedicalChoiceByLink((prev) => ({
                              ...prev,
                              [link.linkId]: "no",
                            }))
                          }
                        />
                        No, keep hidden
                      </label>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={busyId === link.linkId || !choice}
                      onClick={() => handleAccept(link)}
                    >
                      {busyId === link.linkId && (
                        <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                      )}
                      Accept Invite
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busyId === link.linkId}
                      onClick={() => handleDeclineOrRevoke(link, "decline")}
                    >
                      Decline
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {activeLinks.length > 0 ? (
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Your Assigned Trainer
            </p>
            {activeLinks.map((link) => (
              <div
                key={link.linkId}
                className="space-y-3 rounded-lg border p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-medium text-foreground">
                      {link.trainerName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {link.trainerEmail}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    disabled={busyId === link.linkId}
                    onClick={() => handleDeclineOrRevoke(link, "revoke")}
                  >
                    <UserX className="mr-1 h-3.5 w-3.5" />
                    Disconnect
                  </Button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-muted/30 p-3">
                  <div className="space-y-0.5">
                    <p className="text-xs font-medium">
                      Share medical notes with {link.trainerName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Currently:{" "}
                      <strong>
                        {link.shareMedicalNotes ? "Yes (Visible)" : "No (Hidden)"}
                      </strong>
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <Button
                      type="button"
                      size="xs"
                      variant={link.shareMedicalNotes ? "default" : "outline"}
                      disabled={busyId === link.linkId}
                      onClick={() => handleToggleMedicalNotes(link, true)}
                    >
                      Yes
                    </Button>
                    <Button
                      type="button"
                      size="xs"
                      variant={!link.shareMedicalNotes ? "default" : "outline"}
                      disabled={busyId === link.linkId}
                      onClick={() => handleToggleMedicalNotes(link, false)}
                    >
                      No
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : pendingLinks.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No trainer assigned yet. When a trainer invites you, their request
            will appear here for your approval.
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
