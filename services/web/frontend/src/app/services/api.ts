export const API_URL = import.meta.env.API_URL || "http://localhost:3000";

export const loginUrl = `${API_URL}/api/auth/discord/login`;

export const inviteUrl = (serverId?: string) =>
  `${API_URL}/api/discord/invite${serverId ? `?serverId=${serverId}` : ""}`;
