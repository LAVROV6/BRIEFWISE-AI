import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { AnchorHTMLAttributes, ReactElement } from "react";
import LoginPage from "@/app/login/page";
import RegisterPage from "@/app/register/page";
import AppHeader from "@/components/AppHeader";
import { AuthProvider, RequireAuth } from "@/lib/auth";
import { jsonResponse, mockApi } from "@/test/fetch-mock";

const router = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => router }));

vi.mock("next/link", () => ({
  default: ({ href, ...props }: AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...props} />
  )
}));

const me = { id: "u1", email: "a@example.com" };
const signedOut = { "GET /auth/me": jsonResponse(401, { error: { code: "UNAUTHENTICATED" } }) };
const signedIn = { "GET /auth/me": jsonResponse(200, { data: me }) };

function renderWithAuth(ui: ReactElement) {
  return render(<AuthProvider>{ui}</AuthProvider>);
}

let api: ReturnType<typeof mockApi>;

beforeEach(() => {
  api = mockApi(signedOut);
});

describe("LoginPage", () => {
  it("posts to /api/auth/login (not /api/api) and goes to the briefs list", async () => {
    const user = userEvent.setup();
    api.routes["POST /auth/login"] = jsonResponse(200, { message: "Login successful.", user: me });

    renderWithAuth(<LoginPage />);
    await user.type(screen.getByLabelText("Email address"), "  A@Example.com ");
    await user.type(screen.getByLabelText("Password"), "correct-horse-battery");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(api.callsTo("POST /auth/login")).toEqual([
      { email: "a@example.com", password: "correct-horse-battery" }
    ]);
    expect(api.fetchMock).toHaveBeenCalledWith(
      "http://localhost:4000/api/auth/login",
      expect.objectContaining({ credentials: "include" })
    );
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/briefs"));
  });

  it("shows the server's message for wrong credentials and stays on the page", async () => {
    const user = userEvent.setup();
    api.routes["POST /auth/login"] = jsonResponse(401, { message: "Invalid email or password." });

    renderWithAuth(<LoginPage />);
    await user.type(screen.getByLabelText("Email address"), "a@example.com");
    await user.type(screen.getByLabelText("Password"), "wrong-password");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password.");
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("sends an already signed-in user straight to their briefs", async () => {
    Object.assign(api.routes, signedIn);

    renderWithAuth(<LoginPage />);

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/briefs"));
  });
});

describe("RegisterPage", () => {
  it("posts to /api/auth/register and goes to the briefs list", async () => {
    const user = userEvent.setup();
    api.routes["POST /auth/register"] = jsonResponse(201, { message: "Account created successfully.", user: me });

    renderWithAuth(<RegisterPage />);
    await user.type(screen.getByLabelText("Email address"), "a@example.com");
    await user.type(screen.getByLabelText("Password"), "correct-horse-battery");
    await user.type(screen.getByLabelText("Confirm password"), "correct-horse-battery");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(api.callsTo("POST /auth/register")).toHaveLength(1);
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/briefs"));
  });

  it("does not call the API when the passwords do not match", async () => {
    const user = userEvent.setup();

    renderWithAuth(<RegisterPage />);
    await user.type(screen.getByLabelText("Email address"), "a@example.com");
    await user.type(screen.getByLabelText("Password"), "correct-horse-battery");
    await user.type(screen.getByLabelText("Confirm password"), "something-else");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Your passwords do not match.");
    expect(api.callsTo("POST /auth/register")).toHaveLength(0);
  });
});

describe("RequireAuth", () => {
  it("redirects to /login and hides the page when nobody is signed in", async () => {
    renderWithAuth(<RequireAuth><p>Secret briefs</p></RequireAuth>);

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/login"));
    expect(screen.queryByText("Secret briefs")).not.toBeInTheDocument();
  });

  it("shows the page for a signed-in user", async () => {
    Object.assign(api.routes, signedIn);

    renderWithAuth(<RequireAuth><p>Secret briefs</p></RequireAuth>);

    expect(await screen.findByText("Secret briefs")).toBeInTheDocument();
    expect(router.replace).not.toHaveBeenCalled();
  });
});

describe("AppHeader", () => {
  it("is hidden when signed out", async () => {
    renderWithAuth(<AppHeader />);

    await waitFor(() => expect(api.callsTo("GET /auth/me")).toHaveLength(1));
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  });

  it("shows the user's email and logs out", async () => {
    const user = userEvent.setup();
    Object.assign(api.routes, signedIn);
    api.routes["POST /auth/logout"] = jsonResponse(200, { message: "Logged out successfully." });

    renderWithAuth(<AppHeader />);

    expect(await screen.findByText("a@example.com")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Log out" }));

    expect(api.callsTo("POST /auth/logout")).toHaveLength(1);
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/login"));
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  });
});
