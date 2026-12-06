// @vitest-environment node
import { AccessTokenError } from "@auth0/nextjs-auth0/errors";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const sdk = vi.hoisted(() => ({ getAccessToken: vi.fn() }));
vi.mock("@/lib/auth0", () => ({ auth0: sdk }));

const {
  ApiError,
  getMe,
  getProfile,
  getMyProfile,
  updateMyProfile,
  completeOnboarding,
  createEntry,
  updateEntry,
  deleteEntry,
  reorderEntries,
  replaceSkills,
  deleteMe,
  resendVerificationEmail,
  getProject,
  listMyProjects,
  createProject,
  updateProject,
  deleteProject,
  addAttachment,
  updateAttachment,
  deleteAttachment,
  reorderAttachments,
  createUpload,
  listNotifications,
  getUnreadNotificationCount,
  markNotificationRead,
  markAllNotificationsRead,
  respondToInvitation,
  listProjectTeam,
  inviteTeamMember,
  addExternalTeamMember,
  removeTeamMember,
  leaveProjectTeam,
  lookupUsers,
  getIntegrations,
  connectGithub,
  linkGithub,
  disconnectGithub,
  generateResume,
  unsubscribeInvitationEmail,
} = await import("./client");

const ME = {
  id: "0b6f2c1e-1111-4222-8333-444455556666",
  name: "Ani",
  email: "ani@example.com",
  avatarUrl: null,
  headline: "",
  verified: true,
  isPublic: true,
  onboarded: true,
  identities: ["google-oauth2"],
};

describe("M8 downloads and public unsubscribe", () => {
  it("requests PDF bytes with the server access token and no cache", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(
        new Response("%PDF-test", { headers: { "Content-Type": "application/pdf" } }),
      );
    vi.stubGlobal("fetch", fetcher);
    expect(new TextDecoder().decode(await generateResume({ sections: [] }))).toBe("%PDF-test");
    expect(fetcher.mock.calls[0]![1]).toMatchObject({
      cache: "no-store",
      headers: { Authorization: "Bearer tok-123", Accept: "application/pdf" },
    });
  });
  it("refuses a successful response that is not a PDF", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(new Response("{}", { headers: { "Content-Type": "application/json" } })),
    );
    await expect(generateResume({ sections: [] })).rejects.toMatchObject({ status: 502 });
  });
  it("unsubscribes without an Auth0 session and keeps the token out of the URL", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(
        new Response('{"unsubscribed":true}', { headers: { "Content-Type": "application/json" } }),
      );
    vi.stubGlobal("fetch", fetcher);
    expect(await unsubscribeInvitationEmail("signed-token")).toEqual({ unsubscribed: true });
    expect(sdk.getAccessToken).not.toHaveBeenCalled();
    expect(fetcher.mock.calls[0]![0].href).not.toContain("signed-token");
    expect(fetcher.mock.calls[0]![1].body).toBe('{"token":"signed-token"}');
  });
});

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

beforeEach(() => {
  vi.stubEnv("API_BASE_URL", "http://api.test:3001");
  sdk.getAccessToken.mockResolvedValue({ token: "tok-123" });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

async function failure(): Promise<InstanceType<typeof ApiError>> {
  const err: unknown = await getMe().catch((e: unknown) => e);
  expect(err).toBeInstanceOf(ApiError);
  return err as InstanceType<typeof ApiError>;
}

describe("getMe", () => {
  it("calls GET /v1/me with the bearer token and returns the account", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(200, ME));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getMe()).resolves.toEqual(ME);
    const [url, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(url.toString()).toBe("http://api.test:3001/v1/me");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer tok-123");
    expect(init.cache).toBe("no-store");
  });

  it.each([
    [401, { code: "UNAUTHENTICATED", message: "authentication required" }],
    [429, { code: "RATE_LIMITED", message: "too many requests" }],
    [503, { code: "AUTH_UNAVAILABLE", message: "authentication is temporarily unavailable" }],
  ])("turns the API's %i envelope into an ApiError with its code", async (status, body) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(status, body)));
    const err = await failure();
    expect([err.status, err.code, err.message]).toEqual([status, body.code, body.message]);
  });

  it("keeps a non-envelope failure generic", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("<html>bad gateway</html>", { status: 502 })),
    );
    const err = await failure();
    expect([err.status, err.code]).toEqual([502, "UNKNOWN_ERROR"]);
  });

  it("reports an unreachable API as 503 API_UNREACHABLE", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));
    const err = await failure();
    expect([err.status, err.code]).toEqual([503, "API_UNREACHABLE"]);
  });

  it("refuses to call anything when API_BASE_URL is not set", async () => {
    vi.stubEnv("API_BASE_URL", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const err = await failure();
    expect(err.code).toBe("API_NOT_CONFIGURED");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("asks the user to sign in again when no access token can be had", async () => {
    sdk.getAccessToken.mockRejectedValue(
      new AccessTokenError("missing_refresh_token", "The access token has expired."),
    );
    vi.stubGlobal("fetch", vi.fn());
    const err = await failure();
    expect([err.status, err.code]).toEqual([401, "UNAUTHENTICATED"]);
  });

  it("does not hide an unexpected error from the SDK", async () => {
    sdk.getAccessToken.mockRejectedValue(new Error("config broken"));
    await expect(getMe()).rejects.toThrow("config broken");
  });
});

const UID = "0b6f2c1e-1111-4222-8333-444455556666";
const call = (fetchMock: ReturnType<typeof vi.fn>) =>
  fetchMock.mock.calls[0] as [URL, RequestInit & { headers: Record<string, string> }];

describe("getProfile", () => {
  it("sends the token when there is a session", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(200, { id: UID }));
    vi.stubGlobal("fetch", fetchMock);
    await getProfile(UID);
    const [url, init] = call(fetchMock);
    expect(url.pathname).toBe(`/v1/users/${UID}`);
    expect(init.method).toBe("GET");
    expect(init.headers.Authorization).toBe("Bearer tok-123");
  });

  it("reads anonymously when there is no session", async () => {
    sdk.getAccessToken.mockRejectedValue(new AccessTokenError("missing_session", "no session"));
    const fetchMock = vi.fn().mockResolvedValue(json(200, { id: UID }));
    vi.stubGlobal("fetch", fetchMock);
    await getProfile(UID);
    expect(call(fetchMock)[1].headers.Authorization).toBeUndefined();
  });

  it("does not read anonymously when the session has expired", async () => {
    sdk.getAccessToken.mockRejectedValue(
      new AccessTokenError("missing_refresh_token", "The access token has expired."),
    );
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(getProfile(UID)).rejects.toMatchObject({ status: 401, code: "UNAUTHENTICATED" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("still fails on an unexpected SDK error instead of reading anonymously", async () => {
    sdk.getAccessToken.mockRejectedValue(new Error("config broken"));
    vi.stubGlobal("fetch", vi.fn());
    await expect(getProfile(UID)).rejects.toThrow("config broken");
  });

  it.each(["..", "%2e%2e", "u_001", `${UID}/x`, ""])(
    "never sends %j to the API: NOT_FOUND",
    async (id) => {
      const fetchMock = vi.fn();
      vi.stubGlobal("fetch", fetchMock);
      await expect(getProfile(id)).rejects.toMatchObject({ status: 404, code: "NOT_FOUND" });
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it("passes the API's 404 through", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(json(404, { code: "NOT_FOUND", message: "no such profile" })),
    );
    await expect(getProfile(UID)).rejects.toMatchObject({ status: 404, code: "NOT_FOUND" });
  });
});

describe("writes and the caller's own profile", () => {
  it("requires a session for GET /v1/me/profile", async () => {
    sdk.getAccessToken.mockRejectedValue(new AccessTokenError("missing_session", "no session"));
    vi.stubGlobal("fetch", vi.fn());
    await expect(getMyProfile()).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
  });

  it("PATCHes the header as JSON with the token", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(200, { id: UID }));
    vi.stubGlobal("fetch", fetchMock);
    await updateMyProfile({ isPublic: false, links: { github: null } });
    const [url, init] = call(fetchMock);
    expect([url.pathname, init.method, init.body]).toEqual([
      "/v1/me/profile",
      "PATCH",
      '{"isPublic":false,"links":{"github":null}}',
    ]);
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(init.headers.Authorization).toBe("Bearer tok-123");
  });

  it("surfaces VALIDATION_FAILED", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(json(400, { code: "VALIDATION_FAILED", message: "bad" })),
    );
    await expect(updateMyProfile({ name: "" })).rejects.toMatchObject({
      status: 400,
      code: "VALIDATION_FAILED",
    });
  });

  it("POSTs onboarding completion", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(200, { onboarded: true }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(completeOnboarding()).resolves.toEqual({ onboarded: true });
    const [url, init] = call(fetchMock);
    expect([url.pathname, init.method, init.body]).toEqual([
      "/v1/me/onboarding/complete",
      "POST",
      undefined,
    ]);
  });
});

describe("section entries", () => {
  it.each([
    ["POST", () => createEntry("education", { degree: "x" }), "/v1/me/education"],
    ["PATCH", () => updateEntry("experience", UID, { title: "x" }), `/v1/me/experience/${UID}`],
    ["PUT", () => reorderEntries("certifications", [UID]), "/v1/me/certifications/order"],
    ["PUT", () => replaceSkills(["TS"]), "/v1/me/skills"],
  ])("%s goes to the section's path with the token", async (method, run, path) => {
    const fetchMock = vi.fn().mockResolvedValue(json(200, {}));
    vi.stubGlobal("fetch", fetchMock);
    await run();
    const [url, init] = call(fetchMock);
    expect([init.method, url.pathname]).toEqual([method, path]);
    expect(init.headers.Authorization).toBe("Bearer tok-123");
  });

  it("DELETE accepts the API's empty 204", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(deleteEntry("education", UID)).resolves.toBeUndefined();
    expect(call(fetchMock)[1].method).toBe("DELETE");
  });

  it("sends the id list as the reorder body", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(200, []));
    vi.stubGlobal("fetch", fetchMock);
    await reorderEntries("education", [UID]);
    expect(call(fetchMock)[1].body).toBe(JSON.stringify({ ids: [UID] }));
  });

  it.each(["..", "u_1", `${UID}/x`])("never sends the entry id %j", async (id) => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(updateEntry("education", id, { degree: "x" })).rejects.toMatchObject({
      status: 404,
    });
    await expect(deleteEntry("education", id)).rejects.toMatchObject({ status: 404 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(["ORDER_STALE", "LIMIT_REACHED"])("surfaces %s", async (code) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(409, { code, message: "x" })));
    await expect(reorderEntries("education", [UID])).rejects.toMatchObject({ status: 409, code });
  });
});

describe("deleteMe", () => {
  it("DELETEs /v1/me with the token and accepts the empty 204", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(deleteMe()).resolves.toBeUndefined();
    const [url, init] = call(fetchMock);
    expect([init.method, url.pathname]).toEqual(["DELETE", "/v1/me"]);
    expect(init.headers.Authorization).toBe("Bearer tok-123");
  });

  it("surfaces the API's failure", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(json(404, { code: "NOT_FOUND", message: "gone" })),
    );
    await expect(deleteMe()).rejects.toMatchObject({ status: 404, code: "NOT_FOUND" });
  });
});

describe("getProject", () => {
  it("sends the token when there is a session", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(200, { id: UID }));
    vi.stubGlobal("fetch", fetchMock);
    await getProject(UID);
    const [url, init] = call(fetchMock);
    expect(url.pathname).toBe(`/v1/projects/${UID}`);
    expect(init.headers.Authorization).toBe("Bearer tok-123");
  });

  it("reads anonymously when there is no session", async () => {
    sdk.getAccessToken.mockRejectedValue(new AccessTokenError("missing_session", "no session"));
    const fetchMock = vi.fn().mockResolvedValue(json(200, { id: UID }));
    vi.stubGlobal("fetch", fetchMock);
    await getProject(UID);
    expect(call(fetchMock)[1].headers.Authorization).toBeUndefined();
  });

  it.each(["..", "ecoroute", `${UID}/attachments`, ""])(
    "never sends %j to the API: NOT_FOUND",
    async (id) => {
      const fetchMock = vi.fn();
      vi.stubGlobal("fetch", fetchMock);
      await expect(getProject(id)).rejects.toMatchObject({ status: 404, code: "NOT_FOUND" });
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );
});

describe("listMyProjects", () => {
  it("requires a session and sends the filters, dropping empty ones", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(200, { items: [], nextCursor: null }));
    vi.stubGlobal("fetch", fetchMock);
    await listMyProjects({ q: "C++ & Go", category: "course", sort: "name_asc", tag: "" });
    const [url, init] = call(fetchMock);
    expect(url.pathname).toBe("/v1/me/projects");
    expect(url.searchParams.get("q")).toBe("C++ & Go");
    expect(url.searchParams.get("category")).toBe("course");
    expect(url.searchParams.get("sort")).toBe("name_asc");
    expect(url.searchParams.has("tag")).toBe(false);
    expect(init.headers.Authorization).toBe("Bearer tok-123");
  });

  it("does not read anonymously", async () => {
    sdk.getAccessToken.mockRejectedValue(new AccessTokenError("missing_session", "no session"));
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(listMyProjects()).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("project writes", () => {
  it("POSTs the body as JSON with the token and returns the project", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(201, { id: UID }));
    vi.stubGlobal("fetch", fetchMock);
    await createProject({ title: "T" });
    const [url, init] = call(fetchMock);
    expect(url.pathname).toBe("/v1/projects");
    expect(init.method).toBe("POST");
    expect(init.headers.Authorization).toBe("Bearer tok-123");
    expect(JSON.parse(init.body as string)).toEqual({ title: "T" });
  });

  it("carries the API's field details on a refusal", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        json(400, {
          code: "VALIDATION_FAILED",
          message: "bad",
          details: [{ path: "title", message: "x" }],
        }),
      ),
    );
    await expect(createProject({ title: "" })).rejects.toMatchObject({
      status: 400,
      details: [{ path: "title", message: "x" }],
    });
  });

  it("PATCHes by id, DELETE accepts the empty 204, and neither sends a non-UUID", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(200, { id: UID }));
    vi.stubGlobal("fetch", fetchMock);
    await updateProject(UID, { title: "T" });
    expect(call(fetchMock)[1].method).toBe("PATCH");
    expect(call(fetchMock)[0].pathname).toBe(`/v1/projects/${UID}`);
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    await expect(deleteProject(UID)).resolves.toBeUndefined();
    const guard = vi.fn();
    vi.stubGlobal("fetch", guard);
    await expect(deleteProject("../me")).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(updateProject("x", {})).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(guard).not.toHaveBeenCalled();
  });

  it("requires a session", async () => {
    sdk.getAccessToken.mockRejectedValue(new AccessTokenError("missing_session", "no session"));
    vi.stubGlobal("fetch", vi.fn());
    await expect(createProject({ title: "T" })).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
  });
});

describe("attachments and uploads", () => {
  const PID = "5c1d9a3e-aaaa-4bbb-8ccc-ddddeeeeffff";
  const AID = "6c1d9a3e-aaaa-4bbb-8ccc-ddddeeeeffff";

  it("addAttachment POSTs to the project's attachments with the token", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(201, { id: AID }));
    vi.stubGlobal("fetch", fetchMock);
    await addAttachment(PID, { type: "link", url: "https://x.test" });
    const [url, init] = call(fetchMock);
    expect(url.pathname).toBe(`/v1/projects/${PID}/attachments`);
    expect(init.method).toBe("POST");
    expect(init.headers.Authorization).toBe("Bearer tok-123");
  });

  it("update, delete and reorder use their paths and methods", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(200, []));
    const last = (m: typeof fetchMock) =>
      m.mock.calls.at(-1) as [URL, RequestInit & { headers: Record<string, string> }];
    vi.stubGlobal("fetch", fetchMock);
    await updateAttachment(PID, AID, { title: "T" });
    expect([last(fetchMock)[0].pathname, last(fetchMock)[1].method]).toEqual([
      `/v1/projects/${PID}/attachments/${AID}`,
      "PATCH",
    ]);
    await reorderAttachments(PID, [AID]);
    expect([last(fetchMock)[0].pathname, last(fetchMock)[1].method]).toEqual([
      `/v1/projects/${PID}/attachments/order`,
      "PUT",
    ]);
    expect(JSON.parse(last(fetchMock)[1].body as string)).toEqual({ ids: [AID] });
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    await expect(deleteAttachment(PID, AID)).resolves.toBeUndefined();
  });

  it("never sends a non-UUID id", async () => {
    const guard = vi.fn();
    vi.stubGlobal("fetch", guard);
    await expect(
      addAttachment("..", { type: "link", url: "https://x.test" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(deleteAttachment(PID, "../x")).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(reorderAttachments("x", [])).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(guard).not.toHaveBeenCalled();
  });

  it("createUpload POSTs the request and passes STORAGE_UNAVAILABLE through", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(json(503, { code: "STORAGE_UNAVAILABLE", message: "no bucket" }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(
      createUpload({ purpose: "avatar", contentType: "image/png", size: 3 }),
    ).rejects.toMatchObject({ status: 503, code: "STORAGE_UNAVAILABLE" });
    expect(call(fetchMock)[0].pathname).toBe("/v1/me/uploads");
    expect(call(fetchMock)[1].method).toBe("POST");
  });
});

describe("notifications", () => {
  const NID = "0b6f2c1e-1111-4222-8333-444455556666";

  it("lists with limit and cursor, reads the count, marks one and all", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json(200, { items: [], nextCursor: null }))
      .mockResolvedValueOnce(json(200, { count: 4 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(json(200, { updated: 4 }));
    vi.stubGlobal("fetch", fetchMock);
    await listNotifications({ limit: 15, cursor: "a b" });
    await expect(getUnreadNotificationCount()).resolves.toEqual({ count: 4 });
    await expect(markNotificationRead(NID)).resolves.toBeUndefined();
    await expect(markAllNotificationsRead()).resolves.toEqual({ updated: 4 });
    const urls = fetchMock.mock.calls.map(
      (c) => `${(c[1] as RequestInit).method} ${(c[0] as URL).pathname}${(c[0] as URL).search}`,
    );
    expect(urls).toEqual([
      "GET /v1/me/notifications?limit=15&cursor=a+b",
      "GET /v1/me/notifications/unread-count",
      `POST /v1/me/notifications/${NID}/read`,
      "POST /v1/me/notifications/read-all",
    ]);
  });

  it("never sends a non-UUID id", async () => {
    const guard = vi.fn();
    vi.stubGlobal("fetch", guard);
    await expect(markNotificationRead("../x")).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(guard).not.toHaveBeenCalled();
  });

  it("answers an invitation by project id, and never sends a non-UUID", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(200, {}));
    vi.stubGlobal("fetch", fetchMock);
    await respondToInvitation(NID, "reject");
    const [url, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect([init.method, url.pathname]).toEqual(["POST", `/v1/projects/${NID}/team/me/reject`]);
    await expect(respondToInvitation("../x", "accept")).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("team", () => {
  const PID = "0b6f2c1e-1111-4222-8333-444455556601";
  const MID = "0b6f2c1e-1111-4222-8333-444455556602";

  it("calls the team endpoints with the right method and path", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json(200, { items: [{ id: MID }] }))
      .mockResolvedValueOnce(json(201, { id: MID }))
      .mockResolvedValueOnce(json(201, { id: MID }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(json(200, { items: [] }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(listProjectTeam(PID)).resolves.toEqual([{ id: MID }]);
    await inviteTeamMember(PID, { userId: MID, role: null });
    await addExternalTeamMember(PID, { name: "Ani" });
    await removeTeamMember(PID, MID);
    await removeTeamMember(PID, MID, { pendingOnly: true });
    await leaveProjectTeam(PID);
    await lookupUsers("Ан и");
    const calls = fetchMock.mock.calls.map(
      (c) => `${(c[1] as RequestInit).method} ${(c[0] as URL).pathname}${(c[0] as URL).search}`,
    );
    expect(calls).toEqual([
      `GET /v1/projects/${PID}/team`,
      `POST /v1/projects/${PID}/team`,
      `POST /v1/projects/${PID}/team/external`,
      `DELETE /v1/projects/${PID}/team/${MID}`,
      `DELETE /v1/projects/${PID}/team/${MID}?status=pending`,
      `DELETE /v1/projects/${PID}/team/me`,
      "GET /v1/users/lookup?q=%D0%90%D0%BD%20%D0%B8",
    ]);
    expect(JSON.parse((fetchMock.mock.calls[1]?.[1] as RequestInit).body as string)).toEqual({
      userId: MID,
      role: null,
    });
  });

  it("never sends a non-UUID id", async () => {
    const guard = vi.fn();
    vi.stubGlobal("fetch", guard);
    await expect(listProjectTeam("..")).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(removeTeamMember(PID, "../x")).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(leaveProjectTeam("x")).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(guard).not.toHaveBeenCalled();
  });
});

describe("integrations", () => {
  it("uses the paths and bodies of the contract, with the caller's token", async () => {
    const fetchMock = vi.fn().mockImplementation(async () => json(200, {}));
    vi.stubGlobal("fetch", fetchMock);
    await getIntegrations();
    await connectGithub();
    await linkGithub("ID.TOKEN");
    await disconnectGithub();
    const calls = fetchMock.mock.calls.map(
      (c) => `${(c[1] as RequestInit).method} ${(c[0] as URL).pathname}`,
    );
    expect(calls).toEqual([
      "GET /v1/me/integrations",
      "POST /v1/me/integrations/github/connect",
      "POST /v1/me/integrations/github/link",
      "DELETE /v1/me/integrations/github",
    ]);
    expect(JSON.parse((fetchMock.mock.calls[2]?.[1] as RequestInit).body as string)).toEqual({
      idToken: "ID.TOKEN",
    });
    for (const call of fetchMock.mock.calls) {
      expect(((call[1] as RequestInit).headers as Record<string, string>).Authorization).toBe(
        "Bearer tok-123",
      );
      expect((call[1] as RequestInit).cache).toBe("no-store");
    }
  });

  it("keeps Retry-After on a 429, as seconds", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ code: "GITHUB_RATE_LIMITED", message: "wait" }), {
          status: 429,
          headers: { "content-type": "application/json", "retry-after": "42" },
        }),
      ),
    );
    await expect(connectGithub()).rejects.toMatchObject({
      status: 429,
      code: "GITHUB_RATE_LIMITED",
      retryAfter: 42,
    });
  });

  it("ignores a Retry-After that is not a positive number", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ code: "RATE_LIMITED", message: "x" }), {
          status: 429,
          headers: { "content-type": "application/json", "retry-after": "Wed, 21 Oct 2026" },
        }),
      ),
    );
    const err: unknown = await connectGithub().catch((e: unknown) => e);
    expect((err as InstanceType<typeof ApiError>).retryAfter).toBeUndefined();
  });

  it("an ambiguous revocation arrives as its own code", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(json(502, { code: "GITHUB_REVOKE_FAILED", message: "unknown" })),
    );
    await expect(disconnectGithub()).rejects.toMatchObject({
      status: 502,
      code: "GITHUB_REVOKE_FAILED",
    });
  });
});

describe("resendVerificationEmail", () => {
  it("POSTs /v1/me/verification-email with the token and no body", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(202, { queued: true }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(resendVerificationEmail()).resolves.toEqual({ queued: true });
    const [url, init] = call(fetchMock);
    expect([init.method, url.pathname, init.body]).toEqual([
      "POST",
      "/v1/me/verification-email",
      undefined,
    ]);
    expect(init.headers.Authorization).toBe("Bearer tok-123");
  });

  it.each([
    [409, "EMAIL_ALREADY_VERIFIED"],
    [409, "VERIFICATION_NOT_APPLICABLE"],
    [503, "INTEGRATION_UNAVAILABLE"],
  ])("surfaces %s %s", async (status, code) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(status, { code, message: "x" })));
    await expect(resendVerificationEmail()).rejects.toMatchObject({ status, code });
  });

  it("carries Retry-After of a 429", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ code: "RATE_LIMITED", message: "x" }), {
          status: 429,
          headers: { "Content-Type": "application/json", "Retry-After": "42" },
        }),
      ),
    );
    await expect(resendVerificationEmail()).rejects.toMatchObject({
      status: 429,
      code: "RATE_LIMITED",
      retryAfter: 42,
    });
  });
});
