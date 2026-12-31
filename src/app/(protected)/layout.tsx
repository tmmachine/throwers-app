import Link from "next/link";
import type { ReactNode } from "react";
import { logout } from "@/app/actions";
import { buttonGhost } from "@/components/ui";
import { requirePageSession } from "@/lib/auth-guards";

export const dynamic = "force-dynamic";

export default async function ProtectedLayout({
  children,
}: {
  children: ReactNode;
}) {
  await requirePageSession();

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-zinc-800/80 bg-zinc-950/80 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/" className="group flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-500 text-sm font-black text-zinc-950">
              T
            </span>
            <span className="text-sm font-semibold tracking-tight text-zinc-100 group-hover:text-white">
              Throwers
            </span>
          </Link>
          <div className="flex items-center gap-1">
            <nav className="flex items-center gap-1">
              <Link
                href="/"
                className="rounded-lg px-3 py-1.5 text-xs font-medium text-zinc-400 transition hover:bg-zinc-800/70 hover:text-zinc-100"
              >
                Atletas
              </Link>
            </nav>
            <form action={logout}>
              <button type="submit" className={buttonGhost}>
                Salir
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="flex-1">{children}</main>
    </>
  );
}
