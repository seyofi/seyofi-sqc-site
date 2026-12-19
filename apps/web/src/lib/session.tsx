"use client";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Role } from "@sqc/shared";
import { auth } from "./firebase";

export interface Session {
  user: User;
  uid: string;
  orgId: string;
  role: Role;
  name: string;
}

interface Ctx {
  session: Session | null;
  loading: boolean;
  logout: () => Promise<void>;
}

const SessionContext = createContext<Ctx>({ session: null, loading: true, logout: async () => {} });

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(
    () =>
      onAuthStateChanged(auth, async (user) => {
        if (!user) {
          setSession(null);
          setLoading(false);
          return;
        }
        const token = await user.getIdTokenResult();
        const orgId = token.claims.orgId as string | undefined;
        const role = token.claims.role as Role | undefined;
        setSession(orgId && role ? { user, uid: user.uid, orgId, role, name: user.displayName ?? user.email ?? "" } : null);
        setLoading(false);
      }),
    [],
  );
  return <SessionContext.Provider value={{ session, loading, logout: () => signOut(auth) }}>{children}</SessionContext.Provider>;
}

export const useSession = () => useContext(SessionContext);
export const isStaff = (r?: Role) => r === "admin" || r === "pm" || r === "engineer";
export const isManager = (r?: Role) => r === "admin" || r === "pm";
