import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { AnchorHTMLAttributes } from "react";
import LoginPage from "@/app/login/page";
import RegisterPage from "@/app/register/page";
import { API_URL, jsonResponse, mockFetch } from "@/test/fetch-mock";

const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => router }));

vi.mock("next/link", () => ({
  default: ({ href, ...props }: AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...props} />
  )
}));

let fetchMock: ReturnType<typeof mockFetch>;

beforeEach(() => {
  fetchMock = mockFetch();
});

describe("LoginPage", () => {
  it("posts to /api/auth/login (not /api/api) and goes to the briefs list", async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(
      jsonResponse(200, { message: "Login successful.", user: { id: "u1", email: "a@example.com" } })
    );

    render(<LoginPage />);
    await user.type(screen.getByLabelText("Email address"), "  A@Example.com ");
    await user.type(screen.getByLabelText("Password"), "correct-horse-battery");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(fetchMock).toHaveBeenCalledWith(
      `${API_URL}/auth/login`,
      expect.objectContaining({ method: "POST", credentials: "include" })
    );
    const body = JSON.parse(fetchMock.mock.calls[0][1]!.body as string);
    expect(body).toEqual({ email: "a@example.com", password: "correct-horse-battery" });

    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith("/briefs"));
  });

  it("shows the server's message for wrong credentials and stays on the page", async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(
      jsonResponse(401, { message: "Invalid email or password." })
    );

    render(<LoginPage />);
    await user.type(screen.getByLabelText("Email address"), "a@example.com");
    await user.type(screen.getByLabelText("Password"), "wrong-password");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password.");
    expect(router.replace).not.toHaveBeenCalled();
  });
});

describe("RegisterPage", () => {
  it("posts to /api/auth/register and goes to the briefs list", async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(
      jsonResponse(201, { message: "Account created successfully.", user: { id: "u1", email: "a@example.com" } })
    );

    render(<RegisterPage />);
    await user.type(screen.getByLabelText("Email address"), "a@example.com");
    await user.type(screen.getByLabelText("Password"), "correct-horse-battery");
    await user.type(screen.getByLabelText("Confirm password"), "correct-horse-battery");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(fetchMock).toHaveBeenCalledWith(
      `${API_URL}/auth/register`,
      expect.objectContaining({ method: "POST" })
    );
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith("/briefs"));
  });

  it("does not call the API when the passwords do not match", async () => {
    const user = userEvent.setup();

    render(<RegisterPage />);
    await user.type(screen.getByLabelText("Email address"), "a@example.com");
    await user.type(screen.getByLabelText("Password"), "correct-horse-battery");
    await user.type(screen.getByLabelText("Confirm password"), "something-else");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Your passwords do not match.");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
