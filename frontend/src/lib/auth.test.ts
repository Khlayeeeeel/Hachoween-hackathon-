// @vitest-environment jsdom
import { describe, expect, it, beforeEach } from "vitest";
import { isAuthenticated, login, logout, STATIC_PASSWORD } from "./auth";

describe("Workstation Authentication Gate", () => {
  beforeEach(() => {
    logout();
  });

  it("has the static password set to hackween", () => {
    expect(STATIC_PASSWORD).toBe("hackween");
  });

  it("starts in an unauthenticated state", () => {
    expect(isAuthenticated()).toBe(false);
  });

  it("rejects incorrect passwords", () => {
    const ok = login("wrong-password", "investigator");
    expect(ok).toBe(false);
    expect(isAuthenticated()).toBe(false);
  });

  it("successfully authenticates with hackween", () => {
    const ok = login("hackween", "investigator");
    expect(ok).toBe(true);
    expect(isAuthenticated()).toBe(true);
  });

  it("clears authentication on logout", () => {
    login("hackween", "admin");
    expect(isAuthenticated()).toBe(true);
    logout();
    expect(isAuthenticated()).toBe(false);
  });
});
