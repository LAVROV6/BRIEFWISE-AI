
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiRequest } from "@/lib/api";
import type { Brief } from "@/types";

export default function BriefForm() {
  const router = useRouter();

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    setError("");

    if (title.trim().length < 3) {
      setError("Enter a title of at least 3 characters.");
      return;
    }

    if (content.trim().length < 30) {
      setError("Enter a brief of at least 30 characters.");
      return;
    }

    setLoading(true);

    try {
      const brief = await apiRequest<Brief>("/briefs", {
        method: "POST",
        body: JSON.stringify({
          title: title.trim(),
          content: content.trim()
        })
      });

      router.push(`/briefs/${brief.id}`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to create the brief."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="title" className="block font-medium">
          Project title
        </label>
        <input
          id="title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={120}
          required
          className="mt-1 w-full rounded-lg border p-3"
          placeholder="CampusBookSwap"
        />
      </div>

      <div>
        <label htmlFor="content" className="block font-medium">
          Project brief
        </label>
        <textarea
          id="content"
          value={content}
          onChange={(event) => setContent(event.target.value)}
          maxLength={20000}
          minLength={30}
          required
          rows={10}
          className="mt-1 w-full rounded-lg border p-3"
          placeholder="Describe the problem, users, goals, and expected functionality..."
        />
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="rounded-lg bg-black px-5 py-3 text-white disabled:opacity-50"
      >
        {loading ? "Saving brief..." : "Analyze my brief"}
      </button>
    </form>
  );
}
