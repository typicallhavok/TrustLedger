"use client";

import { Activity, FolderLock, LogOut, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { getSession, signOut, type Session } from "@/lib/store";

const SessionContext = createContext<Session | null>(null);
export const useSession = () => useContext(SessionContext)!;

export function Logo() {
  return (
    <span className="flex items-center gap-2 font-semibold tracking-tight">
      <span className="rounded-md bg-brand p-1.5 text-white">
        <ShieldCheck size={16} />
      </span>
      TrustLedger
    </span>
  );
}

/** Signed-in layout; sends visitors without a session to /login */
export function Shell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    const current = getSession();
    if (current) setSession(current);
    else router.replace("/login");
  }, [router]);

  if (!session) return null;

  const links = [
    { href: "/", label: "Cases", icon: FolderLock, active: path === "/" || path.startsWith("/cases") },
    ...(session.isAdmin
      ? [{ href: "/activity", label: "Activity", icon: Activity, active: path === "/activity" }]
      : []),
  ];

  return (
    <SessionContext.Provider value={session}>
      <div className="min-h-screen md:flex">
        <nav className="flex shrink-0 items-center gap-1 bg-night px-4 py-3 text-white md:sticky md:top-0 md:h-screen md:w-60 md:flex-col md:items-stretch md:py-6">
          <Link href="/" className="mr-3 md:mb-8 md:px-2">
            <Logo />
          </Link>
          {links.map(({ href, label, icon: Icon, active }) => (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition ${
                active ? "bg-white/12 text-white" : "text-white/60 hover:text-white"
              }`}
            >
              <Icon size={16} />
              {label}
            </Link>
          ))}

          <div className="ml-auto flex items-center gap-2 md:ml-0 md:mt-auto md:border-t md:border-white/10 md:px-2 md:pt-4">
            <div className="hidden min-w-0 flex-1 md:block">
              <p className="truncate text-sm">{session.email}</p>
              <p className="text-xs text-white/50">{session.isAdmin ? "Administrator" : "Investigator"}</p>
            </div>
            <button
              aria-label="Sign out"
              title="Sign out"
              className="rounded-md p-2 text-white/60 hover:bg-white/10 hover:text-white"
              onClick={() => {
                signOut();
                router.replace("/login");
              }}
            >
              <LogOut size={16} />
            </button>
          </div>
        </nav>
        <main className="mx-auto w-full max-w-6xl min-w-0 px-4 py-6 md:px-10 md:py-9">{children}</main>
      </div>
    </SessionContext.Provider>
  );
}
