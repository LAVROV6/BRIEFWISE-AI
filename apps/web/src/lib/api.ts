
const API_URL =
  process.env.NEXT_PUBLIC_API_URL ??
  "http://localhost:4000/api";

interface ApiResponse<T> {
  data: T;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers ?? {})
    }
  });

  if (!response.ok) {
    const body = await response.json().catch(() => null);

    throw new Error(
      body?.error?.message ??
      // Auth routes currently return { message } instead of { error }.
      body?.message ??
      `Request failed with status ${response.status}`
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const body = (await response.json()) as ApiResponse<T> | T | null;

  if (
    body &&
    typeof body === "object" &&
    "data" in body &&
    body !== null &&
    Object.prototype.hasOwnProperty.call(body, "data") &&
    !Object.prototype.hasOwnProperty.call(body, "summary") &&
    !Object.prototype.hasOwnProperty.call(body, "requirements") &&
    !Object.prototype.hasOwnProperty.call(body, "errors")
  ) {
    return (body as ApiResponse<T>).data;
  }

  return body as T;
}
