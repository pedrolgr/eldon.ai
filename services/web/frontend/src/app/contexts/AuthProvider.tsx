import { useEffect, useState, type ReactNode } from "react";
import { API_URL, loginUrl } from "../services/api";
import { AuthContext, type Server } from "./authContext";

export function AuthProvider({ children }: { children: ReactNode }) {
  // null enquanto não há sessão válida.
  const [servers, setServers] = useState<Server[] | null>(null);
  const [serversLoading, setServersLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_URL}/api/server`, { credentials: "include" })
      .then((response) => (response.ok ? response.json() : null))
      .then(setServers)
      .catch((error) => console.error("Failed to fetch servers:", error))
      .finally(() => setServersLoading(false));
  }, []);

  const login = () => window.location.assign(loginUrl);

  const logout = async () => {
    await fetch(`${API_URL}/api/auth/logout`, { method: "POST", credentials: "include" });
    setServers(null);
  };

  return (
    <AuthContext.Provider
      value={{ isLogged: servers !== null, servers: servers ?? [], serversLoading, login, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}
