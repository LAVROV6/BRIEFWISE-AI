"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { apiRequest } from "@/lib/api";
import {
  analysisToMarkdown,
  downloadFile,
  requirementsToCsv,
  slugify
} from "@/lib/export";
import type {
  AnalysisResult,
  AnalysisSummary,
  BriefWithAnalyses,
  Clarification,
  Requirement,
  RequirementUpdate
} from "@/types";
import AnalysisResults from "@/components/AnalysisResults";
import ClarificationsPanel from "@/components/ClarificationsPanel";
import LoadingState from "@/components/LoadingState";
import StatusBadge from "@/components/StatusBadge";

function errorMessage(err: unknown, fallback: string) {
  return err instanceof Error ? err.message : fallback;
}

function toSummary(analysis: AnalysisResult): AnalysisSummary {
  return {
    id: analysis.id,
    createdAt: analysis.createdAt,
    model: analysis.model ?? "",
    summary: analysis.summary,
    _count: { requirements: analysis.requirements.length }
  };
}

export default function BriefDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const briefPath = `/briefs/${encodeURIComponent(id)}`;

  const [brief, setBrief] = useState<BriefWithAnalyses | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [history, setHistory] = useState<AnalysisSummary[]>([]);
  const [clarifications, setClarifications] = useState<Clarification[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [actionError, setActionError] = useState("");

  const refreshBrief = useCallback(async () => {
    const data = await apiRequest<BriefWithAnalyses>(briefPath);
    setBrief(data);
    return data;
  }, [briefPath]);

  useEffect(() => {
    apiRequest<BriefWithAnalyses>(briefPath)
      .then((data) => {
        setBrief(data);
        setAnalysis(data.analyses[0] ?? null);
        setClarifications(data.clarifications ?? []);
      })
      .catch((err: unknown) =>
        setLoadError(errorMessage(err, "Unable to load this brief."))
      )
      .finally(() => setLoading(false));

    // History is optional: the page still works without it.
    apiRequest<AnalysisSummary[]>(`${briefPath}/analyses`)
      .then(setHistory)
      .catch(() => setHistory([]));
  }, [briefPath]);

  async function handleAnalyze() {
    setActionError("");
    setAnalyzing(true);
    setBrief((current) => (current ? { ...current, status: "ANALYSING" } : current));

    try {
      const result = await apiRequest<AnalysisResult>(
        `/analyses/briefs/${encodeURIComponent(id)}`,
        { method: "POST" }
      );
      setAnalysis(result);
      setHistory((current) => [toSummary(result), ...current]);
      setBrief((current) => (current ? { ...current, status: "COMPLETED" } : current));
    } catch (err) {
      setActionError(errorMessage(err, "The analysis failed. Please try again."));
      // The server decides the final status (e.g. FAILED, or unchanged when rate limited).
      await refreshBrief().catch(() => undefined);
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleSelectVersion(analysisId: string) {
    if (analysisId === analysis?.id) return;
    setActionError("");

    try {
      setAnalysis(await apiRequest<AnalysisResult>(`/analyses/${encodeURIComponent(analysisId)}`));
    } catch (err) {
      setActionError(errorMessage(err, "Unable to load that version."));
    }
  }

  function replaceRequirements(update: (requirements: Requirement[]) => Requirement[]) {
    setAnalysis((current) =>
      current ? { ...current, requirements: update(current.requirements) } : current
    );
  }

  async function handleUpdateRequirement(requirementId: string, update: RequirementUpdate) {
    const saved = await apiRequest<Requirement>(
      `/requirements/${encodeURIComponent(requirementId)}`,
      { method: "PATCH", body: JSON.stringify(update) }
    );
    replaceRequirements((list) => list.map((r) => (r.id === saved.id ? saved : r)));
  }

  async function handleDeleteRequirement(requirementId: string) {
    await apiRequest(`/requirements/${encodeURIComponent(requirementId)}`, {
      method: "DELETE"
    });
    replaceRequirements((list) => list.filter((r) => r.id !== requirementId));
  }

  async function handleAnswer(question: string, answer: string) {
    const saved = await apiRequest<Clarification>(`${briefPath}/clarifications`, {
      method: "POST",
      body: JSON.stringify({ question, answer })
    });
    setClarifications((current) => [...current, saved]);
  }

  async function handleRemoveAnswer(clarificationId: string) {
    await apiRequest(`${briefPath}/clarifications/${encodeURIComponent(clarificationId)}`, {
      method: "DELETE"
    });
    setClarifications((current) => current.filter((c) => c.id !== clarificationId));
  }

  async function handleDeleteBrief() {
    if (!brief || !window.confirm(`Delete "${brief.title}" and all its analyses?`)) return;
    setActionError("");

    try {
      await apiRequest(briefPath, { method: "DELETE" });
      router.push("/briefs");
    } catch (err) {
      setActionError(errorMessage(err, "Unable to delete this brief."));
    }
  }

  function exportMarkdown() {
    if (!brief || !analysis) return;
    downloadFile(
      `${slugify(brief.title)}-requirements.md`,
      analysisToMarkdown(brief, analysis, clarifications),
      "text/markdown;charset=utf-8"
    );
  }

  function exportCsv() {
    if (!brief || !analysis) return;
    downloadFile(
      `${slugify(brief.title)}-requirements.csv`,
      requirementsToCsv(analysis.requirements),
      "text/csv;charset=utf-8"
    );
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

  const newAnswersSinceAnalysis = analysis
    ? clarifications.filter((c) => new Date(c.createdAt) > new Date(analysis.createdAt)).length
    : clarifications.length;

  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <Link href="/briefs" className="text-sm underline">
        ← Your briefs
      </Link>

      <header className="mt-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="text-3xl font-bold">{brief.title}</h1>
          <StatusBadge status={brief.status} />
        </div>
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

        {analysis && !analyzing && newAnswersSinceAnalysis > 0 && (
          <span className="text-sm text-indigo-700">
            {newAnswersSinceAnalysis} new answer{newAnswersSinceAnalysis === 1 ? "" : "s"} will be
            included when you re-run.
          </span>
        )}

        <button
          type="button"
          onClick={handleDeleteBrief}
          className="ml-auto text-sm text-red-700 underline"
        >
          Delete brief
        </button>
      </div>

      {actionError && (
        <p role="alert" className="mt-4 text-sm text-red-600">
          {actionError}
        </p>
      )}

      {analysis && (
        <div className="mt-8 flex flex-wrap items-center gap-3 rounded-lg border bg-gray-50 p-3 text-sm">
          {history.length > 1 ? (
            <label>
              Version{" "}
              <select
                value={analysis.id}
                onChange={(event) => void handleSelectVersion(event.target.value)}
                className="rounded border bg-white p-1"
              >
                {history.map((version, index) => (
                  <option key={version.id} value={version.id}>
                    {new Date(version.createdAt).toLocaleString()}
                    {index === 0 ? " (latest)" : ""}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <span className="text-gray-600">
              Analysed {new Date(analysis.createdAt).toLocaleString()}
            </span>
          )}

          <span className="ml-auto flex gap-2">
            <button type="button" onClick={exportMarkdown} className="rounded border bg-white px-3 py-1">
              Download Markdown
            </button>
            <button type="button" onClick={exportCsv} className="rounded border bg-white px-3 py-1">
              Download CSV
            </button>
          </span>
        </div>
      )}

      <section className="mt-10" aria-live="polite">
        {analysis ? (
          <AnalysisResults
            analysis={analysis}
            onUpdateRequirement={handleUpdateRequirement}
            onDeleteRequirement={handleDeleteRequirement}
          />
        ) : (
          !analyzing && (
            <p className="text-gray-600">
              This brief has not been analysed yet.
            </p>
          )
        )}
      </section>

      {analysis && (
        <div className="mt-10">
          <ClarificationsPanel
            questions={analysis.rawResult.questions}
            clarifications={clarifications}
            onAnswer={handleAnswer}
            onRemove={handleRemoveAnswer}
          />
        </div>
      )}
    </main>
  );
}
