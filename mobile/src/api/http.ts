// Framework-free HTTP core (no React Native / Expo imports) so it can be tested against a real local server.

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export interface HttpOptions {
  baseUrl: string;
  /** Set when the app is misconfigured; every request fails with this message instead of a confusing network error. */
  configError?: string | null;
  getToken: () => string | null;
  /** Called when the server says the session is no longer valid (expired, revoked, account deleted). */
  onSessionInvalid?: () => void;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export function createHttpClient(opts: HttpOptions) {
  const doFetch = opts.fetchImpl ?? fetch;

  async function request<T>(method: string, path: string, body?: unknown, form?: FormData): Promise<T> {
    if (opts.configError) throw new ApiError(0, opts.configError, "config");
    if (!opts.baseUrl) throw new ApiError(0, "The app has no backend URL configured.", "config");
    const token = opts.getToken();
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, opts.timeoutMs ?? 30000);
    let response: Response;
    try {
      response = await doFetch(`${opts.baseUrl}${path}`, {
        method,
        headers: {
          Accept: "application/json",
          ...(form ? {} : body !== undefined ? { "Content-Type": "application/json" } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: form ?? (body !== undefined ? JSON.stringify(body) : undefined),
        signal: controller.signal,
      });
    } catch {
      throw new ApiError(0, timedOut ? "The server took too long to respond. Please try again." : "Can't reach the SkillLink server. Check your internet connection and try again.", timedOut ? "timeout" : "network");
    } finally {
      clearTimeout(timer);
    }
    const json = (await response.json().catch(() => ({}))) as { message?: string; code?: string };
    if (!response.ok) {
      // Only an explicit "session_invalid" signs the user out. A plain 401 (e.g. wrong password at login) must not.
      if (response.status === 401 && token && json.code === "session_invalid") opts.onSessionInvalid?.();
      const fallback = response.status === 429 ? "Too many requests. Please wait a moment and try again." : response.status >= 500 ? "The server had a problem. Please try again shortly." : "Something went wrong. Please try again.";
      throw new ApiError(response.status, json.message ?? fallback, json.code);
    }
    return json as T;
  }

  return {
    request,
    get: <T,>(path: string) => request<T>("GET", path),
    post: <T,>(path: string, body?: unknown) => request<T>("POST", path, body ?? {}),
    put: <T,>(path: string, body?: unknown) => request<T>("PUT", path, body ?? {}),
    patch: <T,>(path: string, body?: unknown) => request<T>("PATCH", path, body ?? {}),
    del: <T,>(path: string, body?: unknown) => request<T>("DELETE", path, body),
    upload: <T,>(path: string, form: FormData) => request<T>("POST", path, undefined, form),
  };
}
