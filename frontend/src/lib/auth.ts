export const STATIC_PASSWORD = "hackween";
export const AUTH_STORAGE_KEY = "mirage.auth.session.v1";
export const AUTH_USER_KEY = "mirage.auth.user.v1";

export interface AuthUser {
  username: string;
  role: string;
  loginTime: string;
}

export function isAuthenticated(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const session = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (session === "authenticated") return true;
    if (typeof document !== "undefined" && document.cookie.includes("mirage_auth=authenticated")) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function getStoredUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(AUTH_USER_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

export function login(password: string, username: string = "investigator"): boolean {
  if (password.trim() === STATIC_PASSWORD) {
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(AUTH_STORAGE_KEY, "authenticated");
        const user: AuthUser = {
          username: username.trim() || "investigator",
          role: "Senior Financial Investigator",
          loginTime: new Date().toISOString(),
        };
        window.localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
        document.cookie = `mirage_auth=authenticated; path=/; max-age=86400; SameSite=Lax`;
        window.dispatchEvent(new Event("mirage:auth-changed"));
      } catch {
        // ignore
      }
    }
    return true;
  }
  return false;
}

export function logout(): void {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(AUTH_STORAGE_KEY);
      window.localStorage.removeItem(AUTH_USER_KEY);
      document.cookie = `mirage_auth=; path=/; max-age=0; SameSite=Lax`;
      window.dispatchEvent(new Event("mirage:auth-changed"));
    } catch {
      // ignore
    }
  }
}
