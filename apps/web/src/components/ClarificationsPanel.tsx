"use client";

import { useState } from "react";
import type { Clarification } from "@/types";

interface Props {
  questions: string[];
  clarifications: Clarification[];
  onAnswer: (question: string, answer: string) => Promise<void>;
  onRemove: (id: string) => Promise<void>;
}

export default function ClarificationsPanel({
  questions,
  clarifications,
  onAnswer,
  onRemove
}: Props) {
  const answered = new Set(clarifications.map((c) => c.question));
  const open = questions.filter((question) => !answered.has(question));

  return (
    <section aria-labelledby="questions-heading" className="space-y-6">
      <div>
        <h2 id="questions-heading" className="text-xl font-semibold">
          Questions for stakeholders
        </h2>
        <p className="mt-1 text-sm text-gray-600">
          Answer what you can, then re-run the analysis. Your answers are sent
          with the brief so the requirements get more precise.
        </p>
      </div>

      {open.length === 0 ? (
        <p className="text-sm text-gray-600">
          {questions.length === 0 ? "The analysis raised no questions." : "All questions are answered."}
        </p>
      ) : (
        <ul className="space-y-4">
          {open.map((question) => (
            <QuestionItem key={question} question={question} onAnswer={onAnswer} />
          ))}
        </ul>
      )}

      {clarifications.length > 0 && (
        <div>
          <h3 className="font-semibold">Your answers ({clarifications.length})</h3>
          <ul className="mt-2 space-y-2">
            {clarifications.map((clarification) => (
              <AnsweredItem key={clarification.id} clarification={clarification} onRemove={onRemove} />
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function QuestionItem({
  question,
  onAnswer
}: {
  question: string;
  onAnswer: Props["onAnswer"];
}) {
  const [answer, setAnswer] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    setError("");
    setSaving(true);
    try {
      await onAnswer(question, answer.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save your answer.");
      setSaving(false);
    }
  }

  return (
    <li className="rounded-lg border p-4">
      <p className="font-medium">{question}</p>
      <label className="mt-2 block text-sm">
        <span className="sr-only">Answer to: {question}</span>
        <textarea
          value={answer}
          onChange={(event) => setAnswer(event.target.value)}
          maxLength={2000}
          rows={2}
          placeholder="Your answer"
          className="w-full rounded-lg border p-2"
        />
      </label>
      <button
        type="button"
        onClick={save}
        disabled={saving || !answer.trim()}
        className="mt-2 rounded bg-black px-3 py-1 text-sm text-white disabled:opacity-40"
      >
        {saving ? "Saving..." : "Save answer"}
      </button>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {error}
        </p>
      )}
    </li>
  );
}

function AnsweredItem({
  clarification,
  onRemove
}: {
  clarification: Clarification;
  onRemove: Props["onRemove"];
}) {
  const [error, setError] = useState("");

  async function remove() {
    setError("");
    try {
      await onRemove(clarification.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to remove this answer.");
    }
  }

  return (
    <li className="rounded-lg bg-gray-50 p-3 text-sm">
      <p className="font-medium">{clarification.question}</p>
      <p className="mt-1">{clarification.answer}</p>
      <button type="button" onClick={remove} className="mt-1 text-xs text-red-700 underline">
        Remove answer
      </button>
      {error && (
        <p role="alert" className="mt-1 text-red-600">
          {error}
        </p>
      )}
    </li>
  );
}
