"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { apiRequest } from "@/lib/api";
import type { AnalysisResult, BriefWithAnalyses } from "@/types";
import AnalysisResults from "@/components/AnalysisResults";
import LoadingState from "@/components/LoadingState";

function errorMessage(err: unknown, fallback: string) {
  return err instanceof Error ? err.message : fallback;
}

export default function BriefDetail() {
  const { id } = useParams<{ id: string }>();

  const [brief, setBrief] = useState<BriefWithAnalyses | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState("");

  useEffect(() => {
    apiRequest<BriefWithAnalyses>(`/briefs/${encodeURIComponent(id)}`)
      .then((data) => {
        setBrief(data);
        setAnalysis(data.analyses[0] ?? null);
      })
      .catch((err: unknown) =>
        setLoadError(errorMessage(err, "Unable to load this brief."))
      )
      .finally(() => setLoading(false));
  }, [id]);

  async function handleAnalyze() {
    setAnalyzeError("");
    setAnalyzing(true);

    try {
      const result = await apiRequest<AnalysisResult>(
        `/analyses/briefs/${encodeURIComponent(id)}`,
        { method: "POST" }
      );
      setAnalysis(result);
    } catch (err) {
      setAnalyzeError(errorMessage(err, "The analysis failed. Please try again."));
    } finally {
      setAnalyzing(false);
    }
  }

  if (loading) return <LoadingState message="Loading brief..." />;

  if (loadError || !brief) {
    return (
      <main className="mx-auto max-w-4xl px-6 py-12">
        <p role="alert">{loadError || "Brief not found."}</p>
        <Link href="/briefs" className="mt-4 inline-block underline">
          Back to your briefs
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <Link href="/briefs" className="text-sm underline">
        ← Your briefs
      </Link>

      <header className="mt-6">
        <h1 className="text-3xl font-bold">{brief.title}</h1>
        <p className="mt-4 whitespace-pre-wrap leading-7 text-gray-700">
          {brief.content}
        </p>
      </header>

      <div className="mt-8 flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={handleAnalyze}
          disabled={analyzing}
          className="rounded-lg bg-black px-5 py-3 text-white disabled:opacity-50"
        >
          {analyzing
            ? "Analysing... this can take a few seconds"
            : analysis
              ? "Re-run analysis"
              : "Analyse brief"}
        </button>

        {analysis && !analyzing && (
          <span className="text-sm text-gray-500">
            Last analysed {new Date(analysis.createdAt).toLocaleString()}
          </span>
        )}
      </div>

      {analyzeError && (
        <p role="alert" className="mt-4 text-sm text-red-600">
          {analyzeError}
        </p>
      )}

      <section className="mt-10" aria-live="polite">
        {analysis ? (
          <AnalysisResults analysis={analysis} />
        ) : (
          !analyzing && (
            <p className="text-gray-600">
              This brief has not been analysed yet.
            </p>
          )
        )}
      </section>
    </main>
  );
}
