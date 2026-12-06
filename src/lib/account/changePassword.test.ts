import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AUTH0_DB_CONNECTION,
  PASSWORD_RESET_LIMITS,
  createLimiter,
  hasPassword,
  requestPasswordResetEmail,
} from "./changePassword";

const settings = { domain: "tenant.us.auth0.com", clientId: "client-1" };

afterEach(() => vi.restoreAllMocks());

describe("hasPassword", () => {
  it.each([
    ["auth0|65f", true],
    ["google-oauth2|1", false],
    ["github|2", false],
    ["linkedin|3", false],
    ["", false],
    [undefined, false],
    [42, false],
  ])("%s -> %s", (sub, expected) => expect(hasPassword(sub)).toBe(expected));
});

describe("requestPasswordResetEmail", () => {
  it("posts client id, email and the database connection to the tenant", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response("We've just sent you an email"));
    expect(await requestPasswordResetEmail(settings, "ani@example.com", fetcher)).toBe(true);
    const [url, init] = fetcher.mock.calls[0] ?? [];
    expect(url).toBe("https://tenant.us.auth0.com/dbconnections/change_password");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({
      client_id: "client-1",
      email: "ani@example.com",
      connection: AUTH0_DB_CONNECTION,
    });
    expect(AUTH0_DB_CONNECTION).toBe("Username-Password-Authentication");
  });

  it("returns false on a refusal or a network failure, and logs neither the address nor the body", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const refused = vi
      .fn()
      .mockResolvedValue(new Response("secret body ani@example.com", { status: 429 }));
    expect(await requestPasswordResetEmail(settings, "ani@example.com", refused)).toBe(false);
    const down = vi.fn().mockRejectedValue(new Error("boom ani@example.com"));
    expect(await requestPasswordResetEmail(settings, "ani@example.com", down)).toBe(false);
    const logged = log.mock.calls.flat().join(" ");
    expect(logged).toContain("429");
    expect(logged).not.toContain("ani@example.com");
    expect(logged).not.toContain("secret body");
  });
});

describe("createLimiter", () => {
  it("allows one a minute and five an hour per account, and says how long to wait", () => {
    let now = 0;
    const take = createLimiter(PASSWORD_RESET_LIMITS, () => now);
    expect(take("a")).toBe(0);
    now = 10_000;
    expect(take("a")).toBe(50);
    expect(take("b")).toBe(0);
    for (let i = 1; i < 5; i++) {
      now = i * 61_000;
      expect(take("a")).toBe(0);
    }
    now = 5 * 61_000;
    expect(take("a")).toBeGreaterThan(60);
    now = 3_600_000 + 1;
    expect(take("a")).toBe(0);
  });
});
