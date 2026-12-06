// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ getSession: vi.fn() }));
vi.mock("@/lib/auth0", () => ({ auth0: session }));
const fetcher = vi.fn();

const load = async () => (await import("./passwordActions")).requestPasswordChangeAction;

beforeEach(() => {
  vi.resetModules();
  fetcher.mockReset().mockResolvedValue(new Response("ok"));
  vi.stubGlobal("fetch", fetcher);
  vi.stubEnv("AUTH0_DOMAIN", "tenant.us.auth0.com");
  vi.stubEnv("AUTH0_CLIENT_ID", "client-1");
  session.getSession.mockResolvedValue({ user: { sub: "auth0|1", email: "ani@example.com" } });
});

describe("requestPasswordChangeAction", () => {
  it("asks Auth0 to email the session's own address and returns nothing else", async () => {
    const action = await load();
    expect(await action()).toEqual({ ok: true });
    expect(fetcher).toHaveBeenCalledTimes(1);
    const body = JSON.parse(fetcher.mock.calls[0]?.[1].body);
    expect(body).toMatchObject({ email: "ani@example.com", client_id: "client-1" });
  });

  it("refuses a visitor without calling Auth0", async () => {
    session.getSession.mockResolvedValue(null);
    expect(await (await load())()).toEqual({ ok: false, code: "UNAUTHENTICATED" });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("refuses a social login, which has no password here", async () => {
    session.getSession.mockResolvedValue({
      user: { sub: "google-oauth2|1", email: "ani@example.com" },
    });
    expect(await (await load())()).toEqual({ ok: false, code: "NOT_ALLOWED" });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it.each([[undefined], [""], [42]])(
    "answers FAILED without calling Auth0 when the session email is %s",
    async (email) => {
      session.getSession.mockResolvedValue({ user: { sub: "auth0|1", email } });
      expect(await (await load())()).toEqual({ ok: false, code: "FAILED" });
      expect(fetcher).not.toHaveBeenCalled();
    },
  );

  it("limits a second request in the same minute and does not call Auth0 for it", async () => {
    const action = await load();
    await action();
    expect(await action()).toEqual({ ok: false, code: "RATE_LIMITED" });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("answers FAILED when Auth0 refuses or the tenant is not configured", async () => {
    fetcher.mockResolvedValue(new Response("no", { status: 500 }));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await (await load())()).toEqual({ ok: false, code: "FAILED" });
    vi.resetModules();
    vi.stubEnv("AUTH0_DOMAIN", "");
    expect(await (await load())()).toEqual({ ok: false, code: "FAILED" });
  });
});
