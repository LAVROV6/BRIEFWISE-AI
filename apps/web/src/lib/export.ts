import type {
  AnalysisResult,
  Brief,
  Clarification,
  Requirement
} from "@/types";

const label = (value: string) => value.replace("_", " ").toLowerCase();

/** A shareable Markdown report of one analysis. Rejected requirements are left out. */
export function analysisToMarkdown(
  brief: Brief,
  analysis: AnalysisResult,
  clarifications: Clarification[] = []
) {
  const result = analysis.rawResult;
  const requirements = analysis.requirements.filter((r) => r.status !== "REJECTED");
  const lines: string[] = [
    `# ${brief.title}`,
    "",
    `_Analysed ${new Date(analysis.createdAt).toISOString().slice(0, 10)} with Briefwise AI_`,
    "",
    "## Summary",
    "",
    analysis.summary,
    "",
    "## Requirements",
    ""
  ];

  if (requirements.length === 0) {
    lines.push("_None._");
  } else {
    lines.push("| # | Requirement | Type | Priority | Status |", "|---|---|---|---|---|");
    requirements.forEach((r, index) => {
      // Escape pipes so a description can't break the table.
      const description = r.description.replace(/\|/g, "\\|").replace(/\n/g, " ");
      lines.push(
        `| ${index + 1} | ${description} | ${label(r.type)} | ${label(r.priority)} | ${label(r.status)} |`
      );
    });
  }

  const list = (heading: string, items: string[]) => {
    lines.push("", `## ${heading}`, "");
    lines.push(...(items.length ? items.map((item) => `- ${item}`) : ["_None._"]));
  };

  list("Ambiguities", result.ambiguities);
  list("Assumptions", result.assumptions);
  list(
    "Risks",
    result.risks.map((risk) => `**${label(risk.severity)}**: ${risk.description}`)
  );
  list("Open questions", result.questions);

  if (clarifications.length) {
    list(
      "Answered questions",
      clarifications.map((c) => `**${c.question}** ${c.answer}`)
    );
  }

  return lines.join("\n") + "\n";
}

// Spreadsheet apps treat cells starting with these as formulas, so prefix
// them to prevent CSV/formula injection.
const FORMULA_PREFIX = /^[=+\-@\t\r]/;

function csvCell(value: string) {
  const safe = FORMULA_PREFIX.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** CSV of requirements, ready to import into Jira, Linear or a spreadsheet. */
export function requirementsToCsv(requirements: Requirement[]) {
  const header = ["Description", "Type", "Priority", "Status"];
  const rows = requirements.map((r) => [r.description, r.type, r.priority, r.status]);

  return [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

export function slugify(text: string) {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "brief"
  );
}

export function downloadFile(filename: string, content: string, mimeType: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
