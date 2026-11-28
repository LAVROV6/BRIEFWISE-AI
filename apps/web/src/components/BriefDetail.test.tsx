import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { AnchorHTMLAttributes } from "react";
import BriefDetail from "@/components/BriefDetail";
import type { AnalysisResult, BriefWithAnalyses } from "@/types";
import { API_URL, deferred, jsonResponse, mockFetch } from "@/test/fetch-mock";

vi.mock("next/navigation", () => ({
  useParams: () => ({ id: "brief-1" })
}));

vi.mock("next/link", () => ({
  default: ({ href, ...props }: AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...props} />
  )
}));

const brief: BriefWithAnalyses = {
  id: "brief-1",
  title: "Campus Book Swap",
  content: "A marketplace where students exchange used textbooks.",
  status: "PENDING",
  createdAt: "2026-11-01T10:00:00.000Z",
  updatedAt: "2026-11-01T10:00:00.000Z",
  analyses: []
};

function makeAnalysis(summary: string): AnalysisResult {
  return {
    id: `analysis-${summary}`,
    summary,
    createdAt: "2026-11-02T10:00:00.000Z",
    rawResult: {
      summary,
      requirements: [
        { description: "Students can list a textbook.", type: "FUNCTIONAL", priority: "HIGH" }
      ],
      ambiguities: ["Does money change hands?"],
      assumptions: ["Users have a university email."],
      risks: [{ description: "Low listing volume at launch.", severity: "MEDIUM" }],
      questions: ["Should the platform handle payments?"]
    },
    requirements: [
      {
        id: "req-1",
        description: "Students can list a textbook.",
        type: "FUNCTIONAL",
        priority: "HIGH"
      }
    ]
  };
}

let fetchMock: ReturnType<typeof mockFetch>;

beforeEach(() => {
  fetchMock = mockFetch();
});

describe("BriefDetail", () => {
  it("shows the brief and an Analyse button when it has not been analysed", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { data: brief }));

    render(<BriefDetail />);

    expect(await screen.findByRole("heading", { name: brief.title })).toBeInTheDocument();
    expect(screen.getByText(brief.content)).toBeInTheDocument();
    expect(screen.getByText(/has not been analysed yet/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Analyse brief" })).toBeEnabled();

    expect(fetchMock).toHaveBeenCalledWith(
      `${API_URL}/briefs/brief-1`,
      expect.objectContaining({ credentials: "include" })
    );
  });

  it("runs the analysis when Analyse is clicked and shows the results", async () => {
    const user = userEvent.setup();
    const analysisRequest = deferred<Response>();

    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { data: brief }))
      .mockReturnValueOnce(analysisRequest.promise);

    render(<BriefDetail />);
    await user.click(await screen.findByRole("button", { name: "Analyse brief" }));

    // While the request is in flight the button is disabled, so it can't be double-submitted.
    const busyButton = screen.getByRole("button", { name: /analysing/i });
    expect(busyButton).toBeDisabled();

    expect(fetchMock).toHaveBeenLastCalledWith(
      `${API_URL}/analyses/briefs/brief-1`,
      expect.objectContaining({ method: "POST", credentials: "include" })
    );

    analysisRequest.resolve(
      jsonResponse(201, { data: makeAnalysis("A campus textbook marketplace.") })
    );

    expect(await screen.findByText("A campus textbook marketplace.")).toBeInTheDocument();
    expect(screen.getByText("Students can list a textbook.")).toBeInTheDocument();
    expect(screen.getByText("Does money change hands?")).toBeInTheDocument();
    expect(screen.getByText("Users have a university email.")).toBeInTheDocument();
    expect(screen.getByText("Low listing volume at launch.")).toBeInTheDocument();
    expect(screen.getByText("Should the platform handle payments?")).toBeInTheDocument();

    expect(screen.getByRole("button", { name: "Re-run analysis" })).toBeEnabled();
    expect(screen.queryByText(/has not been analysed yet/i)).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("shows the API error and re-enables the button when the analysis fails", async () => {
    const user = userEvent.setup();

    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { data: brief }))
      .mockResolvedValueOnce(
        jsonResponse(429, {
          error: {
            code: "RATE_LIMITED",
            message: "Too many analysis requests. Try again later."
          }
        })
      );

    render(<BriefDetail />);
    await user.click(await screen.findByRole("button", { name: "Analyse brief" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Too many analysis requests. Try again later."
    );
    expect(screen.getByRole("button", { name: "Analyse brief" })).toBeEnabled();
    expect(screen.getByText(/has not been analysed yet/i)).toBeInTheDocument();
  });

  it("keeps the previous analysis visible when a re-run fails", async () => {
    const user = userEvent.setup();

    fetchMock
      .mockResolvedValueOnce(
        jsonResponse(200, { data: { ...brief, analyses: [makeAnalysis("Previous summary")] } })
      )
      .mockResolvedValueOnce(
        jsonResponse(502, {
          error: { code: "AI_INVALID_OUTPUT", message: "The AI response does not match the required analysis format" }
        })
      );

    render(<BriefDetail />);

    expect(await screen.findByText("Previous summary")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Re-run analysis" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/does not match/);
    expect(screen.getByText("Previous summary")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Re-run analysis" })).toBeEnabled();
  });

  it("replaces the old results when a re-run succeeds", async () => {
    const user = userEvent.setup();

    fetchMock
      .mockResolvedValueOnce(
        jsonResponse(200, { data: { ...brief, analyses: [makeAnalysis("Old summary")] } })
      )
      .mockResolvedValueOnce(jsonResponse(201, { data: makeAnalysis("New summary") }));

    render(<BriefDetail />);
    await user.click(await screen.findByRole("button", { name: "Re-run analysis" }));

    expect(await screen.findByText("New summary")).toBeInTheDocument();
    expect(screen.queryByText("Old summary")).not.toBeInTheDocument();
  });

  it("shows an error with a way back when the brief cannot be loaded", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(404, { error: { code: "BRIEF_NOT_FOUND", message: "Brief not found" } })
    );

    render(<BriefDetail />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Brief not found");
    expect(screen.getByRole("link", { name: /back to your briefs/i })).toHaveAttribute(
      "href",
      "/briefs"
    );
    expect(screen.queryByRole("button", { name: /analyse/i })).not.toBeInTheDocument();
  });

  it("shows the session-expired message from the API", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(401, {
        error: { code: "INVALID_TOKEN", message: "Your session is invalid or expired" }
      })
    );

    render(<BriefDetail />);

    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("Your session is invalid or expired")
    );
  });
});
