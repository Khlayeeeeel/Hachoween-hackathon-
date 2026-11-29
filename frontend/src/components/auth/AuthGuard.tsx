"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { isAuthenticated } from "@/lib/auth";
import { LoginInterface } from "@/components/auth/LoginInterface";

interface AuthGuardProps {
  children: React.ReactNode;
}

export function AuthGuard({ children }: AuthGuardProps) {
  const pathname = usePathname();
  const [authed, setAuthed] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      return isAuthenticated();
    }
    return false;
  });

  useEffect(() => {
    const check = () => {
      setAuthed(isAuthenticated());
    };
    check();

    window.addEventListener("mirage:auth-changed", check);
    return () => {
      window.removeEventListener("mirage:auth-changed", check);
    };
  }, []);

  // Dedicated login route handles its own layout
  if (pathname === "/login") {
    return <>{children}</>;
  }

  // If not authenticated, immediately show the login interface with password prompt
  if (!authed) {
    return <LoginInterface onSuccess={() => setAuthed(true)} />;
  }

  return <>{children}</>;
}
