const baseUrl = (process.env.WORKIT_API_URL || "http://localhost:3001").replace(/\/+$/, "");

type Session = { token: string; userId: string };
let session: Session | undefined;

async function send(path: string, init: RequestInit, token?: string) {
  let response: Response;
  try {
    response = await fetch(`${baseUrl}/api${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    });
  } catch {
    throw new Error(`The workIT backend is not reachable at ${baseUrl}. Start it and try again.`);
  }
  const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  return { response, body };
}

function failure(response: Response, body: Record<string, unknown>) {
  return new Error(typeof body.message === "string" ? `${body.message} (HTTP ${response.status})` : `The backend responded with HTTP ${response.status}.`);
}

async function login(): Promise<Session> {
  const { response, body } = await send("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: process.env.WORKIT_EMAIL, password: process.env.WORKIT_PASSWORD }),
  });
  if (!response.ok) throw failure(response, body);
  const data = body as { token: string; user: { id: string } };
  return { token: data.token, userId: data.user.id };
}

export async function currentUserId() {
  session ??= await login();
  return session.userId;
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  session ??= await login();
  let { response, body } = await send(path, init, session.token);
  if (response.status === 401) {
    session = await login();
    ({ response, body } = await send(path, init, session.token));
  }
  if (!response.ok) throw failure(response, body);
  return body as T;
}
