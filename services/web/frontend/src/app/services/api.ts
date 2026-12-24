export const API_URL = import.meta.env.API_URL || "http://localhost:3000";

export const loginUrl = `${API_URL}/api/auth/discord/login`;

export const inviteUrl = (serverId?: string) =>
  `${API_URL}/api/discord/invite${serverId ? `?serverId=${serverId}` : ""}`;

/** Erro com o status HTTP; o texto de cada um fica nas traduções do painel. */
export class ApiError extends Error {
  status: number;

  constructor(status: number) {
    super(`HTTP ${status}`);
    this.status = status;
  }
}

/** Chama a API com a sessão do painel. */
export async function request<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(`${API_URL}/api${path}`, {
    method,
    credentials: "include",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) throw new ApiError(response.status);

  return (await response.json()) as T;
}
