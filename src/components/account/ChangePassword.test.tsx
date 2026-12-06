import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderInApp } from "@/testing/render";
import { en } from "@/data/locales/en";
import { ru } from "@/data/locales/ru";
import { am } from "@/data/locales/am";
import { ChangePassword } from "./ChangePassword";

// A plain function, not `vi.fn().mockRejectedValue`: with this vitest the spy's own bookkeeping of
// a rejected result is reported as an unhandled rejection, though the component handles it.
const action = vi.hoisted(() => ({
  result: (async () => ({ ok: true })) as () => Promise<unknown>,
  calls: 0,
}));
vi.mock("@/lib/account/passwordActions", () => ({
  requestPasswordChangeAction: () => {
    action.calls += 1;
    return action.result();
  },
}));

const answer = (value: unknown) => {
  action.result = async () => value;
};

beforeEach(() => {
  action.calls = 0;
  answer({ ok: true });
});

describe("ChangePassword", () => {
  it.each([
    ["en", en],
    ["ru", ru],
    ["am", am],
  ] as const)("says an email was sent, in %s", async (language, t) => {
    renderInApp(<ChangePassword />, language);
    fireEvent.click(screen.getByRole("button", { name: t.changePassword.button }));
    expect(await screen.findByText(t.changePassword.sent)).toBeVisible();
    expect(action.calls).toBe(1);
  });

  it("shows the limit, a failure and a lost session as such, never as sent", async () => {
    renderInApp(<ChangePassword />);
    for (const [code, text] of [
      ["RATE_LIMITED", en.changePassword.rateLimited],
      ["FAILED", en.changePassword.failed],
      ["UNAUTHENTICATED", en.changePassword.signInAgain],
    ] as const) {
      answer({ ok: false, code });
      fireEvent.click(screen.getByRole("button", { name: en.changePassword.button }));
      expect(await screen.findByText(text)).toBeVisible();
      expect(screen.queryByText(en.changePassword.sent)).not.toBeInTheDocument();
    }
  });

  it("shows a thrown action as a failure and keeps the button usable", async () => {
    action.result = async () => {
      throw new TypeError("offline");
    };
    renderInApp(<ChangePassword />);
    fireEvent.click(screen.getByRole("button", { name: en.changePassword.button }));
    expect(await screen.findByText(en.changePassword.failed)).toBeVisible();
    await waitFor(() => expect(screen.getByRole("button")).toBeEnabled());
  });
});
