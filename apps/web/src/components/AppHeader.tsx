"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";

export default function AppHeader() {
  const { status, user, signOut } = useAuth();
  const router = useRouter();

  async function handleSignOut() {
    await signOut();
    router.replace("/login");
  }

  // The login and register pages have their own full-screen layout.
  if (status !== "authenticated" || !user) return null;

  return (
    <header className="border-b bg-white">
      <nav
        aria-label="Main"
        className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-6 py-4"
      >
        <Link href="/briefs" className="flex items-center gap-2 font-bold">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500 text-white">
            B
          </span>
          Briefwise<span className="text-indigo-500">AI</span>
        </Link>

        <div className="flex flex-wrap items-center gap-4 text-sm">
          <Link href="/briefs" className="hover:underline">
            My briefs
          </Link>
          <Link href="/" className="hover:underline">
            New brief
          </Link>
          <span className="text-gray-500" data-testid="current-user">
            {user.email}
          </span>
          <button
            type="button"
            onClick={handleSignOut}
            className="rounded-lg border px-3 py-1.5 hover:bg-gray-50"
          >
            Log out
          </button>
        </div>
      </nav>
    </header>
  );
}
