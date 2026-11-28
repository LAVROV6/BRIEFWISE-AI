import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import BriefForm from "@/components/BriefForm";
import { exampleBriefs } from "@/lib/example-briefs";
import { jsonResponse, mockApi } from "@/test/fetch-mock";

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

describe("BriefForm", () => {
  it("fills the form from an example brief", async () => {
    const user = userEvent.setup();
    mockApi();
    render(<BriefForm />);

    await user.click(screen.getByRole("button", { name: exampleBriefs[1].label }));

    expect(screen.getByLabelText("Project title")).toHaveValue(exampleBriefs[1].title);
    expect(screen.getByLabelText("Project brief")).toHaveValue(exampleBriefs[1].content);
  });

  it("saves the brief and opens its page", async () => {
    const user = userEvent.setup();
    const api = mockApi({
      "POST /briefs": jsonResponse(201, { data: { id: "new-brief" } })
    });
    render(<BriefForm />);

    await user.click(screen.getByRole("button", { name: exampleBriefs[0].label }));
    await user.click(screen.getByRole("button", { name: "Save brief and continue" }));

    expect(api.callsTo("POST /briefs")).toEqual([
      { title: exampleBriefs[0].title, content: exampleBriefs[0].content }
    ]);
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/briefs/new-brief"));
  });

  it("validates the length before calling the API", async () => {
    const user = userEvent.setup();
    const api = mockApi();
    render(<BriefForm />);

    await user.type(screen.getByLabelText("Project title"), "App");
    await user.type(screen.getByLabelText("Project brief"), "Too short");
    await user.click(screen.getByRole("button", { name: "Save brief and continue" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("at least 30 characters");
    expect(api.fetchMock).not.toHaveBeenCalled();
  });
});
