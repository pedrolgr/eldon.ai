import { createContext } from "react";

export interface Server {
  id: string;
  name: string;
  owner: boolean;
  icon_url: string | null;
  isBotActive: boolean;
}

export interface AuthContextValue {
  isLogged: boolean;
  servers: Server[];
  serversLoading: boolean;
  login: () => void;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
