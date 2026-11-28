"use client";

import { useState } from "react";
import type {
  Priority,
  Requirement,
  RequirementStatus,
  RequirementType,
  RequirementUpdate
} from "@/types";

const types: RequirementType[] = ["FUNCTIONAL", "NON_FUNCTIONAL"];
const priorities: Priority[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];

const statusStyles: Record<RequirementStatus, string> = {
  PROPOSED: "border-gray-200",
  ACCEPTED: "border-green-400 bg-green-50",
  REJECTED: "border-gray-200 bg-gray-50 opacity-60"
};

const label = (value: string) => value.replace("_", " ").toLowerCase();

interface Handlers {
  onUpdate?: (id: string, update: RequirementUpdate) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

export default function RequirementList({
  requirements,
  onUpdate,
  onDelete
}: { requirements: Requirement[] } & Handlers) {
  if (requirements.length === 0) {
    return <p>No requirements were extracted.</p>;
  }

  return (
    <ul className="space-y-3">
      {requirements.map((requirement) => (
        <RequirementItem
          key={requirement.id}
          requirement={requirement}
          onUpdate={onUpdate}
          onDelete={onDelete}
        />
      ))}
    </ul>
  );
}

function RequirementItem({
  requirement,
  onUpdate,
  onDelete
}: { requirement: Requirement } & Handlers) {
  const [editing, setEditing] = useState(false);
  const [description, setDescription] = useState(requirement.description);
  const [type, setType] = useState(requirement.type);
  const [priority, setPriority] = useState(requirement.priority);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run(action: () => Promise<void>) {
    setError("");
    setBusy(true);
    try {
      await action();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  function toggleStatus(target: RequirementStatus) {
    if (!onUpdate) return;
    const status = requirement.status === target ? "PROPOSED" : target;
    void run(() => onUpdate(requirement.id, { status }));
  }

  async function save() {
    if (!onUpdate) return;
    if (!description.trim()) {
      setError("The requirement can't be empty.");
      return;
    }
    const ok = await run(() =>
      onUpdate(requirement.id, { description: description.trim(), type, priority })
    );
    if (ok) setEditing(false);
  }

  function cancel() {
    setDescription(requirement.description);
    setType(requirement.type);
    setPriority(requirement.priority);
    setError("");
    setEditing(false);
  }

  const editable = Boolean(onUpdate || onDelete);

  return (
    <li
      className={`rounded-lg border p-4 ${statusStyles[requirement.status]}`}
      aria-label={requirement.description}
    >
      {editing ? (
        <div className="space-y-3">
          <label className="block text-sm font-medium">
            Requirement description
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={2000}
              rows={3}
              className="mt-1 w-full rounded-lg border p-2 font-normal"
            />
          </label>
          <div className="flex flex-wrap gap-3 text-sm">
            <label>
              Type{" "}
              <select
                value={type}
                onChange={(event) => setType(event.target.value as RequirementType)}
                className="rounded border p-1"
              >
                {types.map((value) => (
                  <option key={value} value={value}>
                    {label(value)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Priority{" "}
              <select
                value={priority}
                onChange={(event) => setPriority(event.target.value as Priority)}
                className="rounded border p-1"
              >
                {priorities.map((value) => (
                  <option key={value} value={value}>
                    {label(value)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex gap-2 text-sm">
            <button
              type="button"
              onClick={save}
              disabled={busy}
              className="rounded bg-black px-3 py-1 text-white disabled:opacity-50"
            >
              Save
            </button>
            <button type="button" onClick={cancel} className="rounded border px-3 py-1">
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded bg-gray-100 px-2 py-1">{label(requirement.type)}</span>
            <span className="rounded bg-gray-100 px-2 py-1">{label(requirement.priority)}</span>
            {requirement.status !== "PROPOSED" && (
              <span className="rounded bg-white px-2 py-1 font-semibold">
                {label(requirement.status)}
              </span>
            )}
          </div>

          <p className="mt-2">{requirement.description}</p>

          {editable && (
            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              {onUpdate && (
                <>
                  <button
                    type="button"
                    aria-pressed={requirement.status === "ACCEPTED"}
                    disabled={busy}
                    onClick={() => toggleStatus("ACCEPTED")}
                    className="rounded border px-2 py-1 hover:bg-white disabled:opacity-50"
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    aria-pressed={requirement.status === "REJECTED"}
                    disabled={busy}
                    onClick={() => toggleStatus("REJECTED")}
                    className="rounded border px-2 py-1 hover:bg-white disabled:opacity-50"
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setEditing(true)}
                    className="rounded border px-2 py-1 hover:bg-white disabled:opacity-50"
                  >
                    Edit
                  </button>
                </>
              )}
              {onDelete && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void run(() => onDelete(requirement.id))}
                  className="rounded border px-2 py-1 text-red-700 hover:bg-white disabled:opacity-50"
                >
                  Delete
                </button>
              )}
            </div>
          )}
        </>
      )}

      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {error}
        </p>
      )}
    </li>
  );
}
