import { useContext } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DarkModeContext, ThemeWrapper } from "./ThemeWrapper";
import { TOKENS } from "./tokens";

const Toggle = () => {
  const { mode, toggleMode } = useContext(DarkModeContext);
  return <button onClick={toggleMode}>{mode}</button>;
};

afterEach(() => {
  document.documentElement.removeAttribute("style");
  document.body.removeAttribute("style");
  document.cookie = "theme=; max-age=0; path=/";
});

/** F-4: a toggle repaints the page at once, not after a reload. */
describe("ThemeWrapper mode switch", () => {
  const hex = (value: string) => {
    const probe = document.createElement("i");
    probe.style.color = value;
    return probe.style.color;
  };

  it("sets the colour scheme and body colours for the mode it starts in", () => {
    render(
      <ThemeWrapper initialMode="dark">
        <Toggle />
      </ThemeWrapper>,
    );
    expect(document.documentElement.style.colorScheme).toBe("dark");
    expect(document.body.style.backgroundColor).toBe(hex(TOKENS.dark.bg));
  });

  it("follows the toggle without a reload", () => {
    render(
      <ThemeWrapper initialMode="light">
        <Toggle />
      </ThemeWrapper>,
    );
    expect(document.documentElement.style.colorScheme).toBe("light");
    expect(document.body.style.backgroundColor).toBe(hex(TOKENS.light.bg));
    fireEvent.click(screen.getByRole("button"));
    expect(document.documentElement.style.colorScheme).toBe("dark");
    expect(document.body.style.backgroundColor).toBe(hex(TOKENS.dark.bg));
    expect(document.body.style.color).toBe(hex(TOKENS.dark.text));
    fireEvent.click(screen.getByRole("button"));
    expect(document.documentElement.style.colorScheme).toBe("light");
    expect(document.body.style.backgroundColor).toBe(hex(TOKENS.light.bg));
  });
});
