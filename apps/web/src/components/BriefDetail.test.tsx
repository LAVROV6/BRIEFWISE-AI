import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { AnchorHTMLAttributes } from "react";
import BriefDetail from "@/components/BriefDetail";
import { deferred, jsonResponse, mockApi } from "@/test/fetch-mock";
import { BRIEF_ID, baseBrief, makeAnalysis, makeRequirement } from "@/test/fixtures";

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));

vi.mock("next/navigation", () => ({
  useParams: () => ({ id: "brief-1" }),
  useRouter: () => router
}));

vi.mock("next/link", () => ({
  default: ({ href, ...props }: AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...props} />
  )
}));

const BRIEF = `GET /briefs/${BRIEF_ID}`;
const HISTORY = `GET /briefs/${BRIEF_ID}/analyses`;
const ANALYSE = `POST /analyses/briefs/${BRIEF_ID}`;

function setup(brief = baseBrief, history: unknown[] = []) {
  return mockApi({
    [BRIEF]: jsonResponse(200, { data: brief }),
    [HISTORY]: jsonResponse(200, { data: history })
  });
}

function withAnalysis(summary = "Previous summary", overrides = {}) {
  return { ...baseBrief, status: "COMPLETED" as const, analyses: [makeAnalysis(summary, overrides)] };
}

beforeEach(() => {
  vi.restoreAllMocks();
});

describe("BriefDetail: the Analyse button", () => {
  it("shows the brief, its status and an Analyse button before any analysis", async () => {
    setup();
    render(<BriefDetail />);

    expect(await screen.findByRole("heading", { name: baseBrief.title })).toBeInTheDocument();
    expect(screen.getByText(baseBrief.content)).toBeInTheDocument();
    expect(screen.getByText("Not analysed")).toBeInTheDocument();
    expect(screen.getByText(/has not been analysed yet/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Analyse brief" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: /download/i })).not.toBeInTheDocument();
  });

  it("runs the analysis, shows progress, then renders every section", async () => {
    const user = userEvent.setup();
    const { routes, callsTo } = setup();
    const pending = deferred<Response>();
    routes[ANALYSE] = () => pending.promise;

    render(<BriefDetail />);
    await user.click(await screen.findByRole("button", { name: "Analyse brief" }));

    // In flight: disabled so it can't be double-submitted, status shows progress.
    expect(screen.getByRole("button", { name: /analysing/i })).toBeDisabled();
    expect(screen.getByText("Analysing…")).toBeInTheDocument();
    expect(callsTo(ANALYSE)).toHaveLength(1);

    pending.resolve(jsonResponse(201, { data: makeAnalysis("A campus textbook marketplace.") }));

    expect(await screen.findByText("A campus textbook marketplace.")).toBeInTheDocument();
    expect(screen.getByText("Students can list a textbook.")).toBeInTheDocument();
    expect(screen.getByText("Does money change hands?")).toBeInTheDocument();
    expect(screen.getByText("Users have a university email.")).toBeInTheDocument();
    expect(screen.getByText("Low listing volume at launch.")).toBeInTheDocument();
    expect(screen.getByText("Should the platform handle payments?")).toBeInTheDocument();

    expect(screen.getByText("Analysed")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Re-run analysis" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Download Markdown" })).toBeInTheDocument();
    expect(screen.queryByText(/has not been analysed yet/i)).not.toBeInTheDocument();
  });

  it("shows the API error, re-enables the button and reloads the brief's status", async () => {
    const user = userEvent.setup();
    const { routes, callsTo } = setup();
    routes[ANALYSE] = jsonResponse(503, {
      error: {
        code: "AI_QUOTA_EXCEEDED",
        message: "AI analysis is temporarily unavailable because the AI provider's quota has been used up."
      }
    });

    render(<BriefDetail />);
    await user.click(await screen.findByRole("button", { name: "Analyse brief" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/quota has been used up/);
    expect(screen.getByRole("button", { name: "Analyse brief" })).toBeEnabled();
    await waitFor(() => expect(callsTo(BRIEF)).toHaveLength(2));
  });

  it("keeps the previous analysis visible when a re-run fails", async () => {
    const user = userEvent.setup();
    const { routes } = setup(withAnalysis());
    routes[ANALYSE] = jsonResponse(429, {
      error: { code: "RATE_LIMITED", message: "Too many analysis requests. Try again later." }
    });

    render(<BriefDetail />);
    await user.click(await screen.findByRole("button", { name: "Re-run analysis" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Too many analysis requests");
    expect(screen.getByText("Previous summary")).toBeInTheDocument();
  });

  it("replaces the old results when a re-run succeeds", async () => {
    const user = userEvent.setup();
    const { routes } = setup(withAnalysis("Old summary"));
    routes[ANALYSE] = jsonResponse(201, { data: makeAnalysis("New summary") });

    render(<BriefDetail />);
    await user.click(await screen.findByRole("button", { name: "Re-run analysis" }));

    expect(await screen.findByText("New summary")).toBeInTheDocument();
    expect(screen.queryByText("Old summary")).not.toBeInTheDocument();
  });

  it("shows an error with a way back when the brief cannot be loaded", async () => {
    mockApi({
      [BRIEF]: jsonResponse(404, { error: { code: "BRIEF_NOT_FOUND", message: "Brief not found" } })
    });

    render(<BriefDetail />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Brief not found");
    expect(screen.getByRole("link", { name: /back to your briefs/i })).toHaveAttribute("href", "/briefs");
    expect(screen.queryByRole("button", { name: /analyse/i })).not.toBeInTheDocument();
  });
});

describe("BriefDetail: reviewing requirements", () => {
  it("accepts a requirement and updates the accepted count", async () => {
    const user = userEvent.setup();
    const { routes, callsTo } = setup(withAnalysis());
    routes["PATCH /requirements/req-1"] = jsonResponse(200, {
      data: makeRequirement({ status: "ACCEPTED" })
    });

    render(<BriefDetail />);
    expect(await screen.findByText("0 of 1 accepted")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Accept" }));

    expect(callsTo("PATCH /requirements/req-1")).toEqual([{ status: "ACCEPTED" }]);
    expect(await screen.findByText("1 of 1 accepted")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Accept" })).toHaveAttribute("aria-pressed", "true");
  });

  it("edits a requirement's text and priority", async () => {
    const user = userEvent.setup();
    const { routes, callsTo } = setup(withAnalysis());
    routes["PATCH /requirements/req-1"] = (init) =>
      jsonResponse(200, { data: makeRequirement(JSON.parse(String(init?.body))) });

    render(<BriefDetail />);
    await user.click(await screen.findByRole("button", { name: "Edit" }));

    const textbox = screen.getByLabelText("Requirement description");
    await user.clear(textbox);
    await user.type(textbox, "Students can list a textbook with a photo.");
    await user.selectOptions(screen.getByLabelText(/priority/i), "CRITICAL");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(callsTo("PATCH /requirements/req-1")).toEqual([
      { description: "Students can list a textbook with a photo.", type: "FUNCTIONAL", priority: "CRITICAL" }
    ]);
    expect(await screen.findByText("Students can list a textbook with a photo.")).toBeInTheDocument();
    expect(screen.queryByLabelText("Requirement description")).not.toBeInTheDocument();
  });

  it("deletes a requirement", async () => {
    const user = userEvent.setup();
    const { routes } = setup(withAnalysis());
    routes["DELETE /requirements/req-1"] = new Response(null, { status: 204 });

    render(<BriefDetail />);
    await user.click(await screen.findByRole("button", { name: "Delete" }));

    expect(await screen.findByText("No requirements were extracted.")).toBeInTheDocument();
  });

  it("shows an error on the requirement when saving fails", async () => {
    const user = userEvent.setup();
    const { routes } = setup(withAnalysis());
    routes["PATCH /requirements/req-1"] = jsonResponse(404, {
      error: { code: "REQUIREMENT_NOT_FOUND", message: "Requirement not found" }
    });

    render(<BriefDetail />);
    await user.click(await screen.findByRole("button", { name: "Reject" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Requirement not found");
    expect(screen.getByRole("button", { name: "Reject" })).toHaveAttribute("aria-pressed", "false");
  });
});

describe("BriefDetail: answering questions and re-analysing", () => {
  it("saves an answer, then sends it with the next analysis", async () => {
    const user = userEvent.setup();
    const { routes, callsTo } = setup(withAnalysis());
    routes[`POST /briefs/${BRIEF_ID}/clarifications`] = (init) =>
      jsonResponse(201, {
        data: { id: "c1", createdAt: "2026-11-03T10:00:00.000Z", ...JSON.parse(String(init?.body)) }
      });
    routes[ANALYSE] = jsonResponse(201, { data: makeAnalysis("Refined summary") });

    render(<BriefDetail />);
    await user.type(
      await screen.findByLabelText("Answer to: Should the platform handle payments?"),
      "No, swaps only."
    );
    await user.click(screen.getByRole("button", { name: "Save answer" }));

    expect(callsTo(`POST /briefs/${BRIEF_ID}/clarifications`)).toEqual([
      { question: "Should the platform handle payments?", answer: "No, swaps only." }
    ]);
    const answers = await screen.findByText("Your answers (1)");
    expect(within(answers.parentElement!).getByText("No, swaps only.")).toBeInTheDocument();
    expect(screen.getByText(/1 new answer will be included/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Answer to:/)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Re-run analysis" }));
    expect(await screen.findByText("Refined summary")).toBeInTheDocument();
    expect(callsTo(ANALYSE)).toHaveLength(1);
  });

  it("does not allow saving an empty answer", async () => {
    setup(withAnalysis());
    render(<BriefDetail />);

    expect(await screen.findByRole("button", { name: "Save answer" })).toBeDisabled();
  });

  it("removes a saved answer", async () => {
    const user = userEvent.setup();
    const brief = {
      ...withAnalysis(),
      clarifications: [
        { id: "c1", question: "Should the platform handle payments?", answer: "No.", createdAt: "2026-11-01T09:00:00.000Z" }
      ]
    };
    const { routes } = setup(brief);
    routes[`DELETE /briefs/${BRIEF_ID}/clarifications/c1`] = new Response(null, { status: 204 });

    render(<BriefDetail />);
    await user.click(await screen.findByRole("button", { name: "Remove answer" }));

    // The question is open again.
    expect(
      await screen.findByLabelText("Answer to: Should the platform handle payments?")
    ).toBeInTheDocument();
    expect(screen.queryByText("Your answers (1)")).not.toBeInTheDocument();
  });
});

describe("BriefDetail: history, export and delete", () => {
  it("switches to an older analysis version", async () => {
    const user = userEvent.setup();
    const latest = makeAnalysis("Latest summary", { id: "a2", createdAt: "2026-11-03T10:00:00.000Z" });
    const { routes } = setup({ ...baseBrief, analyses: [latest] }, [
      { id: "a2", createdAt: latest.createdAt, model: "m", summary: "Latest summary", _count: { requirements: 1 } },
      { id: "a1", createdAt: "2026-11-01T10:00:00.000Z", model: "m", summary: "First summary", _count: { requirements: 1 } }
    ]);
    routes["GET /analyses/a1"] = jsonResponse(200, { data: makeAnalysis("First summary", { id: "a1" }) });

    render(<BriefDetail />);
    const select = await screen.findByLabelText("Version");
    expect(within(select).getAllByRole("option")).toHaveLength(2);

    await user.selectOptions(select, "a1");

    expect(await screen.findByText("First summary")).toBeInTheDocument();
    expect(screen.queryByText("Latest summary")).not.toBeInTheDocument();
  });

  it("downloads the analysis as Markdown and CSV", async () => {
    const user = userEvent.setup();
    setup(withAnalysis());
    const blobs: Blob[] = [];
    // jsdom doesn't implement object URLs; add them for this test only.
    const original = { create: URL.createObjectURL, revoke: URL.revokeObjectURL };
    URL.createObjectURL = vi.fn((blob: Blob) => {
      blobs.push(blob);
      return "blob:mock";
    });
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    try {
      render(<BriefDetail />);
      await user.click(await screen.findByRole("button", { name: "Download Markdown" }));
      await user.click(screen.getByRole("button", { name: "Download CSV" }));
    } finally {
      URL.createObjectURL = original.create;
      URL.revokeObjectURL = original.revoke;
    }

    expect(click).toHaveBeenCalledTimes(2);
    expect(await blobs[0].text()).toContain("# Campus Book Swap");
    expect(await blobs[1].text()).toContain('"Students can list a textbook.","FUNCTIONAL","HIGH","PROPOSED"');
  });

  it("deletes the brief after confirmation and goes back to the list", async () => {
    const user = userEvent.setup();
    const { routes, callsTo } = setup();
    routes[`DELETE /briefs/${BRIEF_ID}`] = new Response(null, { status: 204 });
    const confirm = vi.spyOn(window, "confirm");

    render(<BriefDetail />);
    const button = await screen.findByRole("button", { name: "Delete brief" });

    confirm.mockReturnValueOnce(false);
    await user.click(button);
    expect(callsTo(`DELETE /briefs/${BRIEF_ID}`)).toHaveLength(0);

    confirm.mockReturnValueOnce(true);
    await user.click(button);
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/briefs"));
    expect(callsTo(`DELETE /briefs/${BRIEF_ID}`)).toHaveLength(1);
  });
});
