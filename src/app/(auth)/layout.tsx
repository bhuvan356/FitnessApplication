import Link from "next/link";
import { Dumbbell } from "lucide-react";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-muted/30 px-4 py-12">
      <Link
        href="/"
        className="mb-6 flex items-center gap-2 text-lg font-semibold tracking-tight text-foreground"
      >
        <Dumbbell className="h-5 w-5" />
        <span>Fitness Application</span>
      </Link>
      <div className="w-full max-w-md">{children}</div>
    </div>
  );
}
