import { describe, expect, it } from "vitest";
import { analysisToMarkdown, requirementsToCsv, slugify } from "@/lib/export";
import { baseBrief, makeAnalysis, makeRequirement } from "@/test/fixtures";

describe("analysisToMarkdown", () => {
  const analysis = makeAnalysis("A campus textbook marketplace.", {
    requirements: [
      makeRequirement({ id: "r1", description: "List a book | with edition", status: "ACCEPTED" }),
      makeRequirement({ id: "r2", description: "Dropped idea", status: "REJECTED" }),
      makeRequirement({ id: "r3", description: "Fast search", type: "NON_FUNCTIONAL", priority: "MEDIUM" })
    ]
  });

  const markdown = analysisToMarkdown(baseBrief, analysis, [
    { id: "c1", question: "Payments?", answer: "No, swaps only.", createdAt: "2026-11-03T00:00:00.000Z" }
  ]);

  it("includes the title, date, summary and every section", () => {
    expect(markdown).toMatch(/^# Campus Book Swap\n/);
    expect(markdown).toContain("_Analysed 2026-11-02 with Briefwise AI_");
    expect(markdown).toContain("## Summary\n\nA campus textbook marketplace.");
    for (const heading of ["Requirements", "Ambiguities", "Assumptions", "Risks", "Open questions"]) {
      expect(markdown).toContain(`## ${heading}`);
    }
    expect(markdown).toContain("- **medium**: Low listing volume at launch.");
    expect(markdown).toContain("## Answered questions\n\n- **Payments?** No, swaps only.");
  });

  it("leaves out rejected requirements and escapes table pipes", () => {
    expect(markdown).toContain("| 1 | List a book \\| with edition | functional | high | accepted |");
    expect(markdown).toContain("| 2 | Fast search | non functional | medium | proposed |");
    expect(markdown).not.toContain("Dropped idea");
  });
});

describe("requirementsToCsv", () => {
  it("writes a header row and quotes every cell", () => {
    const csv = requirementsToCsv([makeRequirement({ description: 'Show "featured" books' })]);

    expect(csv).toBe(
      '"Description","Type","Priority","Status"\r\n' +
        '"Show ""featured"" books","FUNCTIONAL","HIGH","PROPOSED"\r\n'
    );
  });

  it.each(["=HYPERLINK(\"http://evil\")", "+1+1", "-2", "@SUM(A1)"])(
    "neutralises spreadsheet formula %s",
    (description) => {
      const csv = requirementsToCsv([makeRequirement({ description })]);
      const firstCell = csv.split("\r\n")[1].split('","')[0];

      expect(firstCell.startsWith(`"'`)).toBe(true);
    }
  );
});

describe("slugify", () => {
  it.each([
    ["Campus Book Swap", "campus-book-swap"],
    ["  Café & Co!! ", "caf-co"],
    ["???", "brief"]
  ])("%s -> %s", (input, expected) => {
    expect(slugify(input)).toBe(expected);
  });
});
