import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/components/i18n/LanguageContext";
import { ThemeWrapper } from "@/components/theme/ThemeWrapper";
import { renderInApp } from "@/testing/render";
import RichTextEditor from "./RichTextEditor";

// jsdom has no layout; ProseMirror asks for rects while it scrolls the cursor into view.
Range.prototype.getBoundingClientRect = () => new DOMRect();
Range.prototype.getClientRects = () =>
  ({
    length: 0,
    item: () => null,
    [Symbol.iterator]: [][Symbol.iterator],
  }) as unknown as DOMRectList;

const show = (value = "", onChange = vi.fn()) => {
  renderInApp(
    <>
      <span id="lbl">Description</span>
      <RichTextEditor value={value} onChange={onChange} labelId="lbl" />
    </>,
  );
  return onChange;
};

describe("RichTextEditor", () => {
  it("takes no typing while disabled, and takes it again once enabled (GF-QA-002)", async () => {
    const onChange = vi.fn();
    const ui = (disabled: boolean) => (
      <ThemeWrapper initialMode="light">
        <LanguageProvider initialLanguage="en">
          <span id="lbl">Description</span>
          <RichTextEditor
            value="<p>Saved</p>"
            onChange={onChange}
            labelId="lbl"
            disabled={disabled}
          />
        </LanguageProvider>
      </ThemeWrapper>
    );
    const { rerender } = render(ui(true));
    const box = await screen.findByRole("textbox", { name: "Description" });
    await waitFor(() => expect(box).toHaveAttribute("contenteditable", "false"));
    expect(box).toHaveAttribute("aria-disabled", "true");
    rerender(ui(false));
    await waitFor(() => expect(box).toHaveAttribute("contenteditable", "true"));
    expect(box).not.toHaveAttribute("aria-disabled");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("is a named multiline textbox and a toolbar of named toggle buttons with one tab stop", async () => {
    show();
    const box = await screen.findByRole("textbox", { name: "Description" });
    expect(box).toHaveAttribute("aria-multiline", "true");
    const toolbar = screen.getByRole("toolbar", { name: "Formatting" });
    const buttons = toolbar.querySelectorAll("button");
    expect(buttons.length).toBeGreaterThanOrEqual(12);
    for (const b of buttons) expect(b).toHaveAccessibleName();
    expect([...buttons].filter((b) => b.tabIndex === 0)).toHaveLength(1);
  });

  it("offers no image and no table", async () => {
    show();
    await screen.findByRole("textbox", { name: "Description" });
    expect(screen.queryByRole("button", { name: /image|table/i })).toBeNull();
  });

  it("moves along the toolbar with the arrow keys", async () => {
    show();
    await screen.findByRole("textbox", { name: "Description" });
    const [first, second] = screen.getAllByRole("button", { name: /Bold|Italic/ });
    act(() => first!.focus());
    fireEvent.keyDown(first!, { key: "ArrowRight" });
    expect(second).toHaveFocus();
    expect(second!.tabIndex).toBe(0);
    expect(first!.tabIndex).toBe(-1);
  });

  it("reports the edited document as HTML", async () => {
    const onChange = show("<p>Hello</p>");
    await screen.findByRole("textbox", { name: "Description" });
    fireEvent.click(screen.getByRole("button", { name: "Heading 2" }));
    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(onChange).toHaveBeenLastCalledWith("<h2>Hello</h2>");
  });

  it("reports an empty document as an empty string, not as an empty paragraph", async () => {
    const onChange = show("");
    await screen.findByRole("textbox", { name: "Description" });
    fireEvent.click(screen.getByRole("button", { name: "Heading 2" }));
    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(onChange).toHaveBeenLastCalledWith("");
  });

  it("refuses a javascript: link in the link dialog", async () => {
    show("<p>Hello</p>");
    await screen.findByRole("textbox", { name: "Description" });
    fireEvent.click(screen.getByRole("button", { name: "Link" }));
    const input = await screen.findByLabelText("Address");
    fireEvent.change(input, { target: { value: "javascript:alert(1)" } });
    expect(screen.getByText("Enter a full https:// address.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Apply" })).toBeDisabled();
    fireEvent.change(input, { target: { value: "https://ok.test" } });
    expect(screen.getByRole("button", { name: "Apply" })).toBeEnabled();
  });
});
