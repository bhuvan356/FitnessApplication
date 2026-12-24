"use client";

import { useState } from "react";
import { AlertCircle, Ban, CheckCircle2, Shield, ShieldOff } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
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
}

export function UsersManager({
  initialUsers,
  currentAdminId,
}: {
  initialUsers: AdminUserRow[];
  currentAdminId: string;
}) {
  const [users, setUsers] = useState<AdminUserRow[]>(initialUsers);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  async function updateUser(
    id: string,
    payload: { role?: "user" | "admin"; banned?: boolean; banReason?: string | null }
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
        return;
      }

      setUsers((prev) =>
        prev.map((u) =>
          u.id === id
            ? {
                ...u,
                role: json.user.role,
                banned: json.user.banned,
                banReason: json.user.banReason,
              }
            : u
        )
      );
      setStatusMsg(`Updated ${json.user.email}.`);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Users ({users.length})</CardTitle>
        <CardDescription>
          Manage roles and account access. You cannot demote or ban your own
          admin account.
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

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b text-muted-foreground">
                <th className="py-2 pr-4 font-medium">Name</th>
                <th className="py-2 pr-4 font-medium">Email</th>
                <th className="py-2 pr-4 font-medium">Role</th>
                <th className="py-2 pr-4 font-medium">Status</th>
                <th className="py-2 pr-4 font-medium">2FA</th>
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
                  const isAdmin = (u.role ?? "")
                    .split(",")
                    .map((r) => r.trim().toLowerCase())
                    .includes("admin");

                  return (
                    <tr key={u.id} className="border-b last:border-b-0">
                      <td className="py-3 pr-4 font-medium">{u.name}</td>
                      <td className="py-3 pr-4 text-muted-foreground">
                        {u.email}
                      </td>
                      <td className="py-3 pr-4">
                        <span className="inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-xs font-medium">
                          {isAdmin ? "admin" : "user"}
                        </span>
                      </td>
                      <td className="py-3 pr-4">
                        {u.banned ? (
                          <span className="inline-flex items-center rounded-md bg-destructive/15 px-2 py-0.5 text-xs font-medium text-destructive">
                            Banned
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-md bg-accent px-2 py-0.5 text-xs font-medium">
                            Active
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-muted-foreground">
                        {u.twoFactorEnabled ? "On" : "Off"}
                      </td>
                      <td className="py-3 text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busyId === u.id || (isSelf && isAdmin)}
                            onClick={() =>
                              updateUser(u.id, {
                                role: isAdmin ? "user" : "admin",
                              })
                            }
                          >
                            {isAdmin ? (
                              <>
                                <ShieldOff className="mr-1 h-3.5 w-3.5" />
                                Make user
                              </>
                            ) : (
                              <>
                                <Shield className="mr-1 h-3.5 w-3.5" />
                                Make admin
                              </>
                            )}
                          </Button>
                          <Button
                            size="sm"
                            variant={u.banned ? "secondary" : "destructive"}
                            disabled={busyId === u.id || isSelf}
                            onClick={() =>
                              updateUser(u.id, { banned: !u.banned })
                            }
                          >
                            <Ban className="mr-1 h-3.5 w-3.5" />
                            {u.banned ? "Unban" : "Ban"}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
