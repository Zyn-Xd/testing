export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export async function call<T = { ok: true }>(method: "GET" | "POST" | "PUT" | "DELETE", path: string, body?: unknown): Promise<T> {
  const isForm = body instanceof FormData;
  let response: Response;
  try {
    response = await fetch(`/api/${path}`, {
      method,
      body: isForm ? body : body === undefined ? undefined : JSON.stringify(body),
      headers: body !== undefined && !isForm ? { "content-type": "application/json" } : undefined,
    });
  } catch {
    throw new ApiError(0, "No connection. Nothing was saved.");
  }
  const answer = (await response.json().catch(() => null)) as { error?: string } | null;
  if (!response.ok) throw new ApiError(response.status, answer?.error ?? "Something went wrong. Please try again.");
  return answer as T;
}
