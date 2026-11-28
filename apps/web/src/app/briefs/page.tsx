"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiRequest } from "@/lib/api";
import type { Brief } from "@/types";
import BriefCard from "@/components/BriefCard";
import LoadingState from "@/components/LoadingState";
import { RequireAuth } from "@/lib/auth";

export default function BriefsPage() {
  return (
    <RequireAuth>
      <BriefsList />
    </RequireAuth>
  );
}

function BriefsList() {
  const [briefs, setBriefs] = useState<Brief[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest<Brief[]>("/briefs")
      .then(setBriefs)
      .catch((err: unknown) => {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load briefs."
        );
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingState message="Loading your briefs..." />;

  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <div className="mb-8 flex items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">Your briefs</h1>
        <Link href="/" className="underline">
          New brief
        </Link>
      </div>

      {error && <p role="alert">{error}</p>}

      {!error && briefs.length === 0 && (
        <p>No briefs yet. Create your first project brief.</p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {briefs.map((brief) => (
          <BriefCard key={brief.id} brief={brief} />
        ))}
      </div>
    </main>
  );
}