import { describe, expect, it } from "vitest";
import { avatarSrc, isGeneratedAvatar } from "./avatarSrc";

const GRAVATAR_INITIALS =
  "https://s.gravatar.com/avatar/0cc175b9c0f1b6a831c399e269772661?s=480&r=pg&d=https%3A%2F%2Fcdn.auth0.com%2Favatars%2Fle.png";

describe("avatarSrc (D-2)", () => {
  it.each([GRAVATAR_INITIALS, "https://cdn.auth0.com/avatars/le.png"])(
    "drops Auth0's generated initials image: %s",
    (url) => {
      expect(isGeneratedAvatar(url)).toBe(true);
      expect(avatarSrc(url)).toBeUndefined();
    },
  );

  it.each([
    "https://lh3.googleusercontent.com/a/photo=s96",
    "https://s.gravatar.com/avatar/abc?d=mp",
    "https://cdn.auth0.com/other/file.png",
    "https://example.com/avatars/le.png",
    "https://uploads.example.com/me.png",
  ])("keeps a real picture: %s", (url) => {
    expect(avatarSrc(url)).toBe(url);
  });

  it("passes nothing and garbage through as no picture", () => {
    expect(avatarSrc(undefined)).toBeUndefined();
    expect(avatarSrc(null)).toBeUndefined();
    expect(isGeneratedAvatar("not a url")).toBe(false);
  });
});
