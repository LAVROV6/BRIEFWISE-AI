import { vi } from "vitest";

export const API_URL = "http://localhost:4000/api";

export function jsonResponse(status: number, body?: unknown) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" }
  });
}

type Handler =
  | Response
  | ((init: RequestInit | undefined) => Response | Promise<Response>);

/**
 * Replaces global fetch with a router keyed by "METHOD /path", e.g.
 * "POST /analyses/briefs/b1". The real apiRequest helper still runs on top
 * of it. Routes can be changed during a test; unknown routes return 404.
 */
export function mockApi(initialRoutes: Record<string, Handler> = {}) {
  const routes: Record<string, Handler> = { ...initialRoutes };

  const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
    const method = (init?.method ?? "GET").toUpperCase();
    const path = String(input).replace(API_URL, "");
    const handler = routes[`${method} ${path}`];

    if (!handler) {
      return jsonResponse(404, { error: { message: `Unmocked request: ${method} ${path}` } });
    }

    return typeof handler === "function" ? handler(init) : handler.clone();
  });

  vi.stubGlobal("fetch", fetchMock);

  /** Requests made to one route, with their parsed JSON bodies. */
  function callsTo(key: string) {
    return fetchMock.mock.calls
      .filter(([input, init]) => {
        const method = (init?.method ?? "GET").toUpperCase();
        return `${method} ${String(input).replace(API_URL, "")}` === key;
      })
      .map(([, init]) => (init?.body ? JSON.parse(String(init.body)) : undefined));
  }

  return { fetchMock, routes, callsTo };
}

/** A promise you can settle later, for asserting in-flight UI states. */
export function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}
