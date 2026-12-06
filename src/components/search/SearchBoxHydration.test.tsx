import { act } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { hydrateRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/components/i18n/LanguageContext";
import { ThemeWrapper } from "@/components/theme/ThemeWrapper";
import { SearchBox } from "./SearchBox";

const router = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const app = (
  <ThemeWrapper initialMode="light">
    <LanguageProvider initialLanguage="en">
      <SearchBox initialQuery="" />
    </LanguageProvider>
  </ThemeWrapper>
);

let root: Root | undefined;
let container: HTMLElement | undefined;
afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  vi.useRealTimers();
  vi.resetAllMocks();
});

describe("SearchBox before its script has loaded (GF-QA-015)", () => {
  it("keeps what was typed into the server-rendered box, and searches for it", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise(() => {})),
    );
    container = document.createElement("div");
    container.innerHTML = renderToString(app);
    document.body.appendChild(container);
    // The visitor types while the page's JavaScript is still loading.
    const input = container.querySelector("input")!;
    input.value = "iot";
    await act(async () => {
      root = hydrateRoot(container!, app);
    });
    expect(container.querySelector("input")!.value).toBe("iot");
    await act(async () => vi.advanceTimersByTime(400));
    expect(router.replace).toHaveBeenCalledWith("/search?q=iot");
    vi.unstubAllGlobals();
  });
});
