"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Calendar,
  ChevronDown,
  CreditCard,
  Dumbbell,
  Home,
  Lock,
  LogOut,
  Menu,
  Shield,
  Sparkles,
  Tag,
  User as UserIcon,
  Users,
  Utensils,
  X,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface NavUser {
  name: string;
  email: string;
  isAdmin: boolean;
  isTrainer?: boolean;
  hasMemberAccess: boolean;
  effectiveRole: "visitor" | "member" | "trainer" | "admin";
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  membersOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Home", icon: Home },
  { href: "/workout", label: "Workout", icon: Dumbbell, membersOnly: true },
  { href: "/diet", label: "Diet", icon: Utensils, membersOnly: true },
  { href: "/calendar", label: "Calendar", icon: Calendar, membersOnly: true },
  { href: "/pricing", label: "Pricing", icon: Tag },
  { href: "/payments", label: "Payments", icon: CreditCard },
];

export function AppNav({ user }: { user: NavUser | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const navRef = useRef<HTMLElement>(null);
  const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  const items: NavItem[] = [
    ...NAV_ITEMS,
    ...(user?.isTrainer || user?.isAdmin
      ? [{ href: "/trainer", label: "Trainer", icon: Users }]
      : []),
    ...(user?.isAdmin ? [{ href: "/admin", label: "Admin", icon: Shield }] : []),
  ];

  const activeHref =
    items.find((item) =>
      item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)
    )?.href ?? null;

  useLayoutEffect(() => {
    const updatePill = () => {
      if (!activeHref || !navRef.current) {
        setPill((prev) => (prev.ready ? { ...prev, ready: false } : prev));
        return;
      }
      const el = linkRefs.current[activeHref];
      if (!el) return;
      setPill({
        left: el.offsetLeft,
        width: el.offsetWidth,
        ready: true,
      });
    };

    updatePill();
    window.addEventListener("resize", updatePill);
    return () => window.removeEventListener("resize", updatePill);
  }, [activeHref, items.length]);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (
        accountMenuRef.current &&
        !accountMenuRef.current.contains(e.target as Node)
      ) {
        setAccountOpen(false);
      }
    }
    if (accountOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
      return () => document.removeEventListener("mousedown", handleOutsideClick);
    }
    return undefined;
  }, [accountOpen]);

  async function handleSignOut() {
    setSigningOut(true);
    setAccountOpen(false);
    setMobileOpen(false);
    try {
      await authClient.signOut();
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--brand-secondary)]/60 bg-card/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2.5 text-foreground"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--brand-primary)] text-white">
            <Dumbbell className="h-4 w-4" />
          </span>
          <span className="font-heading text-lg font-bold tracking-tight">
            Elev8 Fitness
          </span>
        </Link>

        {/* Desktop navigation with gliding active pill */}
        <nav
          ref={navRef}
          aria-label="Main navigation"
          className="relative hidden items-center gap-1 rounded-full bg-[var(--brand-surface)] p-1 md:flex"
        >
          {pill.ready && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1 bottom-1 left-0 rounded-full bg-[var(--brand-primary)] shadow-xs transition-[transform,width] duration-250 ease-out"
              style={{
                transform: `translateX(${pill.left}px)`,
                width: `${pill.width}px`,
              }}
            />
          )}

          {items.map((item) => {
            const Icon = item.icon;
            const isLocked = Boolean(
              item.membersOnly && (!user || !user.hasMemberAccess)
            );
            const targetHref = isLocked ? "/payments" : item.href;
            const active = activeHref === item.href;

            return (
              <Link
                key={item.href}
                href={targetHref}
                prefetch={false}
                ref={(el) => {
                  linkRefs.current[item.href] = el;
                }}
                title={
                  isLocked
                    ? `${item.label} is members-only — click to upgrade`
                    : item.label
                }
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative z-10 flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors",
                  active
                    ? "text-white font-semibold"
                    : "text-[#2d3e4c] hover:text-[#111111]"
                )}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
                {isLocked && (
                  <Lock className="h-3 w-3 opacity-75" aria-label="Members only" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Desktop right controls */}
        <div className="hidden items-center gap-2 md:flex">
          {user ? (
            <>
              {!user.hasMemberAccess && (
                <Link href="/payments">
                  <Button variant="coral" size="sm">
                    <Sparkles className="h-3.5 w-3.5" />
                    Upgrade
                  </Button>
                </Link>
              )}

              <div ref={accountMenuRef} className="relative">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-expanded={accountOpen}
                  aria-haspopup="menu"
                  onClick={() => setAccountOpen((prev) => !prev)}
                  className="gap-1.5"
                >
                  <UserIcon className="h-3.5 w-3.5" />
                  <span className="max-w-[120px] truncate">{user.name}</span>
                  <ChevronDown
                    className={cn(
                      "h-3.5 w-3.5 transition-transform duration-150",
                      accountOpen && "rotate-180"
                    )}
                  />
                </Button>

                {accountOpen && (
                  <div
                    role="menu"
                    className="menu-origin-grow origin-top-right absolute right-0 mt-2 w-60 rounded-xl border border-[var(--brand-secondary)] bg-card p-2 shadow-lg"
                  >
                    <div className="border-b border-border px-2.5 py-2">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {user.name}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {user.email}
                      </p>
                      <span
                        className={cn(
                          "mt-1.5 inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize",
                          user.effectiveRole === "admin"
                            ? "bg-[var(--brand-primary)] text-white"
                            : user.effectiveRole === "trainer"
                            ? "bg-[var(--brand-highlight)] text-[#111111]"
                            : user.effectiveRole === "member"
                            ? "bg-[var(--brand-secondary)] text-[#111111]"
                            : "bg-[var(--brand-secondary-light)] text-[#111111]"
                        )}
                      >
                        {user.effectiveRole}
                      </span>
                    </div>

                    <div className="mt-1.5 flex flex-col gap-1">
                      <Link
                        href="/profile"
                        role="menuitem"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-foreground hover:bg-[var(--brand-surface)]"
                      >
                        <UserIcon className="h-4 w-4 text-muted-foreground" />
                        Account &amp; Health Profile
                      </Link>
                      <Link
                        href="/payments"
                        role="menuitem"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-foreground hover:bg-[var(--brand-surface)]"
                      >
                        <CreditCard className="h-4 w-4 text-muted-foreground" />
                        Membership &amp; Billing
                      </Link>
                      {user.isAdmin && (
                        <Link
                          href="/admin/users"
                          role="menuitem"
                          onClick={() => setAccountOpen(false)}
                          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-foreground hover:bg-[var(--brand-surface)]"
                        >
                          <Shield className="h-4 w-4 text-muted-foreground" />
                          Admin Users
                        </Link>
                      )}
                      <button
                        type="button"
                        role="menuitem"
                        disabled={signingOut}
                        onClick={handleSignOut}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-[#8f1d14] hover:bg-[#fdecea]"
                      >
                        <LogOut className="h-4 w-4" />
                        {signingOut ? "Signing out..." : "Log out"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <Link href="/login">
                <Button variant="ghost" size="sm">
                  Log in
                </Button>
              </Link>
              <Link href="/signup">
                <Button variant="default" size="sm">
                  Sign up
                </Button>
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu button */}
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden"
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((prev) => !prev)}
        >
          {mobileOpen ? (
            <X className="h-5 w-5" />
          ) : (
            <Menu className="h-5 w-5" />
          )}
        </Button>
      </div>

      {/* Origin-scaled mobile dropdown */}
      {mobileOpen && (
        <div className="menu-origin-grow origin-top-right border-t border-[var(--brand-secondary)]/60 bg-card px-4 py-3 shadow-md md:hidden">
          <nav className="flex flex-col gap-1">
            {items.map((item) => {
              const Icon = item.icon;
              const isLocked = Boolean(
                item.membersOnly && (!user || !user.hasMemberAccess)
              );
              const targetHref = isLocked ? "/payments" : item.href;
              const active = activeHref === item.href;

              return (
                <Link
                  key={item.href}
                  href={targetHref}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium",
                    active
                      ? "bg-[var(--brand-primary)] font-semibold text-white"
                      : "text-foreground hover:bg-[var(--brand-surface)]"
                  )}
                >
                  <span className="flex items-center gap-2">
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </span>
                  {isLocked && <Lock className="h-3.5 w-3.5 opacity-75" />}
                </Link>
              );
            })}
          </nav>

          <div className="mt-3 flex flex-col gap-2 border-t pt-3">
            {user ? (
              <>
                <div className="flex items-center justify-between px-3 text-xs text-muted-foreground">
                  <span className="truncate">{user.email}</span>
                  <span className="rounded-full bg-[var(--brand-slate-soft)] px-2 py-0.5 font-semibold capitalize text-[#111111]">
                    {user.effectiveRole}
                  </span>
                </div>
                {!user.hasMemberAccess && (
                  <Link href="/payments" onClick={() => setMobileOpen(false)}>
                    <Button variant="coral" size="sm" className="w-full">
                      <Sparkles className="h-3.5 w-3.5" />
                      Upgrade to Member
                    </Button>
                  </Link>
                )}
                <Link href="/profile" onClick={() => setMobileOpen(false)}>
                  <Button variant="outline" size="sm" className="w-full">
                    Account &amp; Profile
                  </Button>
                </Link>
                <Button
                  variant="secondary"
                  size="sm"
                  className="w-full"
                  onClick={handleSignOut}
                  disabled={signingOut}
                >
                  <LogOut className="mr-1.5 h-4 w-4" />
                  Log out
                </Button>
              </>
            ) : (
              <div className="flex gap-2">
                <Link
                  href="/login"
                  className="flex-1"
                  onClick={() => setMobileOpen(false)}
                >
                  <Button variant="outline" size="sm" className="w-full">
                    Log in
                  </Button>
                </Link>
                <Link
                  href="/signup"
                  className="flex-1"
                  onClick={() => setMobileOpen(false)}
                >
                  <Button variant="default" size="sm" className="w-full">
                    Sign up
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
