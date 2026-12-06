import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderInApp } from "@/testing/render";
import { projectDetail } from "@/testing/fixtures";
import { EMPTY_PROJECT, toFormValues } from "@/lib/projects/form";
import { ProjectForm } from "./ProjectForm";

const nav = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: nav.push }) }));
const act_ = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
  del: vi.fn(),
  sign: vi.fn(),
}));
vi.mock("@/lib/projects/actions", () => ({
  createProjectAction: act_.create,
  updateProjectAction: act_.update,
  deleteProjectAction: act_.del,
}));
const put = vi.hoisted(() => ({ putFile: vi.fn() }));
vi.mock("@/lib/uploads/putFile", () => ({ putFile: put.putFile }));
vi.mock("@/lib/uploads/actions", () => ({ signUploadAction: act_.sign }));
vi.mock("@/lib/projects/attachmentActions", () => ({
  addAttachmentAction: vi.fn(),
  updateAttachmentAction: vi.fn(),
  deleteAttachmentAction: vi.fn(),
  reorderAttachmentsAction: vi.fn(),
}));
// Tiptap needs a real browser selection API; the editor has its own test.
vi.mock("./RichTextEditorLazy", () => ({
  RichTextEditorLazy: ({
    onChange,
    labelId,
    disabled,
  }: {
    onChange: (h: string) => void;
    labelId: string;
    disabled?: boolean;
  }) => (
    <div
      role="textbox"
      aria-labelledby={labelId}
      aria-disabled={disabled ? "true" : undefined}
      tabIndex={0}
      onInput={() => onChange("<p>desc</p>")}
    />
  ),
}));

beforeEach(() => {
  vi.resetAllMocks();
});

const title = () => screen.getByRole("textbox", { name: /^Title/ });
const type = (el: HTMLElement, value: string) => fireEvent.change(el, { target: { value } });
const save = (name: RegExp | string) => fireEvent.click(screen.getByRole("button", { name }));

describe("ProjectForm, create", () => {
  it("shows the sections and the Create button", () => {
    renderInApp(<ProjectForm mode="create" />);
    expect(screen.getByRole("heading", { level: 1, name: "New project" })).toBeVisible();
    for (const name of [
      "Basics",
      "Description",
      "Details",
      "Technologies and tags",
      "Links and cover",
      "Visibility",
    ]) {
      expect(screen.getByRole("heading", { level: 2, name })).toBeVisible();
    }
    expect(screen.getByRole("button", { name: "Create project" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Delete project" })).toBeNull();
  });

  it("refuses an empty title on the field and in a focused summary, and calls nothing", async () => {
    renderInApp(<ProjectForm mode="create" />);
    save("Create project");
    const alerts = await screen.findAllByRole("alert");
    expect(alerts[0]).toHaveTextContent("Please fix 1 field(s)");
    expect(alerts[0]).toHaveTextContent("This field is required.");
    expect(title()).toHaveAttribute("aria-invalid", "true");
    expect(act_.create).not.toHaveBeenCalled();
  });

  it("saves the typed values, then goes to the project with a flag, not text", async () => {
    act_.create.mockResolvedValue({ ok: true, id: "p-1" });
    renderInApp(<ProjectForm mode="create" />);
    type(title(), "EcoRoute");
    type(screen.getByRole("textbox", { name: /^Course/ }), "Databases");
    save("Create project");
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/projects/p-1?flash=created"));
    expect(act_.create).toHaveBeenCalledWith(
      expect.objectContaining({ title: "EcoRoute", course: "Databases" }),
      [],
    );
  });

  it("keeps every typed value and says so when the save fails", async () => {
    act_.create.mockResolvedValue({ ok: false, code: "API_UNREACHABLE" });
    renderInApp(<ProjectForm mode="create" />);
    type(title(), "EcoRoute");
    save("Create project");
    expect(await screen.findByText(/Could not save the project/)).toBeVisible();
    expect(title()).toHaveValue("EcoRoute");
    expect(nav.push).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Create project" })).toBeEnabled();
  });

  it("shows the API's field refusal on the field, and a thrown action as a save error", async () => {
    act_.create.mockResolvedValueOnce({
      ok: false,
      code: "VALIDATION_FAILED",
      fields: { endDate: "invalid" },
    });
    renderInApp(<ProjectForm mode="create" />);
    type(title(), "EcoRoute");
    save("Create project");
    expect(await screen.findByText(/The server rejected some values/)).toBeVisible();
    expect(screen.getByLabelText("End date")).toHaveAttribute("aria-invalid", "true");
    act_.create.mockRejectedValueOnce(new Error("network"));
    save("Create project");
    await waitFor(() => expect(screen.getByText(/Could not save the project/)).toBeVisible());
  });

  it("asks an expired session to sign in again, back to this form", async () => {
    act_.create.mockResolvedValue({ ok: false, code: "UNAUTHENTICATED" });
    renderInApp(<ProjectForm mode="create" />);
    type(title(), "x");
    save("Create project");
    expect(await screen.findByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/auth/login?returnTo=%2Fprojects%2Fnew",
    );
  });

  it("checks the dates and the URLs before sending", async () => {
    renderInApp(<ProjectForm mode="create" />);
    type(title(), "EcoRoute");
    type(screen.getByLabelText("Start date"), "2025-09-02");
    type(screen.getByLabelText("End date"), "2025-09-01");
    type(screen.getByLabelText("Live demo URL"), "javascript:alert(1)");
    type(screen.getByLabelText("Cover image URL"), "http://x.test/a.png");
    save("Create project");
    expect(await screen.findAllByText("The end must not be before the start.")).not.toHaveLength(0);
    expect(screen.getAllByText("Enter a full https:// address.").length).toBeGreaterThan(0);
    expect(act_.create).not.toHaveBeenCalled();
  });

  it("adds, edits and removes a link row, up to ten", () => {
    renderInApp(<ProjectForm mode="create" />);
    const add = () => fireEvent.click(screen.getByRole("button", { name: "Add link" }));
    add();
    type(screen.getByLabelText("Label 1"), "Docs");
    type(screen.getByLabelText("Address 1"), "https://docs.test");
    fireEvent.click(screen.getByRole("button", { name: "Remove link 1" }));
    expect(screen.queryByLabelText("Label 1")).toBeNull();
  });

  it("disables Add link at ten links", () => {
    const initial = {
      ...EMPTY_PROJECT,
      links: Array.from({ length: 10 }, (_, i) => ({ label: `l${i}`, url: "https://x.test" })),
    };
    renderInApp(<ProjectForm mode="create" initial={initial} />);
    expect(screen.getByRole("button", { name: "Add link" })).toBeDisabled();
  });

  it("adds technologies as chips and removes one by its button", () => {
    renderInApp(<ProjectForm mode="create" />);
    const box = screen.getByRole("combobox", { name: "Technologies" });
    for (const word of ["React", "react", "  Go  "]) {
      type(box, word);
      fireEvent.keyDown(box, { key: "Enter" });
    }
    expect(screen.getAllByText(/^(React|Go)$/)).toHaveLength(2);
    fireEvent.click(
      within(
        screen.getByRole("combobox", { name: "Technologies" }).closest("div")!.parentElement!,
      ).getAllByTestId("CancelIcon")[0]!,
    );
    expect(screen.queryByText("React")).toBeNull();
  });

  it("saves a technology and a tag still in their boxes when the user leaves them (no Enter)", async () => {
    act_.create.mockResolvedValue({ ok: true, id: "p-1" });
    renderInApp(<ProjectForm mode="create" />);
    type(title(), "EcoRoute");
    const tech = screen.getByRole("combobox", { name: "Technologies" });
    type(tech, "React");
    fireEvent.keyDown(tech, { key: "Enter" });
    type(tech, "Playwright");
    fireEvent.blur(tech);
    const tags = screen.getByRole("combobox", { name: "Tags" });
    type(tags, "pending-tag");
    fireEvent.blur(tags);
    expect(screen.getByText("Playwright")).toBeVisible();
    expect(screen.getByText("pending-tag")).toBeVisible();
    save("Create project");
    await waitFor(() =>
      expect(act_.create).toHaveBeenCalledWith(
        expect.objectContaining({ technologies: ["React", "Playwright"], tags: ["pending-tag"] }),
        [],
      ),
    );
  });

  it("names the terms boxes' clear button in the app language", () => {
    renderInApp(<ProjectForm mode="create" initial={{ ...EMPTY_PROJECT, tags: ["iot"] }} />, "ru");
    // MUI's clear button is shown on hover or focus; its title and aria-label carry the text.
    expect(screen.getByTitle("Очистить")).toHaveAttribute("aria-label", "Очистить");
    expect(screen.queryByTitle("Clear")).toBeNull();
  });

  it("says how many items are allowed when there are too many, not how long one may be", async () => {
    // Seeded, not typed: 31 typed chips make this test slow on a CI runner and prove nothing more.
    const initial = {
      ...EMPTY_PROJECT,
      title: "EcoRoute",
      technologies: Array.from({ length: 31 }, (_, i) => `tech${i}`),
    };
    renderInApp(<ProjectForm mode="create" initial={initial} />);
    save("Create project");
    expect((await screen.findAllByText("At most 30 items.")).length).toBeGreaterThan(0);
    expect(screen.queryByText(/255/)).toBeNull();
    expect(act_.create).not.toHaveBeenCalled();
  });

  it("leaves at once on Cancel when nothing changed", () => {
    const confirm = vi.spyOn(window, "confirm");
    renderInApp(<ProjectForm mode="create" />);
    save("Cancel");
    expect(confirm).not.toHaveBeenCalled();
    expect(nav.push).toHaveBeenCalledWith("/projects");
    confirm.mockRestore();
  });

  it("asks before Cancel throws away edits: staying keeps them, confirming leaves", () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    renderInApp(<ProjectForm mode="create" />);
    type(title(), "x");
    save("Cancel");
    expect(confirm).toHaveBeenCalledWith(
      "You have unsaved changes. Leave this page and discard them?",
    );
    expect(nav.push).not.toHaveBeenCalled();
    expect(title()).toHaveValue("x");
    confirm.mockReturnValue(true);
    save("Cancel");
    expect(nav.push).toHaveBeenCalledWith("/projects");
    confirm.mockRestore();
  });

  it("warns before the tab closes with unsaved changes, and not after a save", async () => {
    act_.create.mockResolvedValue({ ok: true, id: "p-1" });
    renderInApp(<ProjectForm mode="create" />);
    const unloads = () => {
      const event = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(unloads()).toBe(false);
    type(title(), "x");
    expect(screen.getByRole("status")).toHaveTextContent("You have unsaved changes.");
    expect(unloads()).toBe(true);
    save("Create project");
    await waitFor(() => expect(nav.push).toHaveBeenCalled());
    // The push fires in the same tick as the state change: wait for the guard to be released.
    await waitFor(() => expect(unloads()).toBe(false));
  });

  it("sends the new project's attachments with it, and hands failed ones to the edit page", async () => {
    act_.create.mockResolvedValue({
      ok: true,
      id: "p-7",
      failedAttachments: [
        { type: "link", url: "https://lost.test", title: "Lost", code: "INVALID_FILE" },
      ],
    });
    renderInApp(<ProjectForm mode="create" />);
    type(title(), "EcoRoute");
    fireEvent.click(screen.getByRole("button", { name: "Add attachment" }));
    const dialog = await screen.findByRole("dialog");
    type(within(dialog).getByLabelText("Address (https://)"), "https://lost.test");
    fireEvent.click(within(dialog).getByRole("button", { name: "Add" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    save("Create project");
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/projects/p-7/edit?flash=created"));
    expect(act_.create).toHaveBeenCalledWith(expect.anything(), [
      { type: "link", url: "https://lost.test", title: "" },
    ]);
    expect(JSON.parse(sessionStorage.getItem("gradfolio.failedAttachments.p-7") ?? "[]")).toEqual([
      { type: "link", url: "https://lost.test", title: "Lost", code: "INVALID_FILE" },
    ]);
  });

  it("adding an attachment in the dialog does not submit the project form", async () => {
    renderInApp(<ProjectForm mode="create" />);
    type(title(), "EcoRoute");
    fireEvent.click(screen.getByRole("button", { name: "Add attachment" }));
    const dialog = await screen.findByRole("dialog");
    type(within(dialog).getByLabelText("Address (https://)"), "https://a.test");
    fireEvent.click(within(dialog).getByRole("button", { name: "Add" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(act_.create).not.toHaveBeenCalled();
    expect(nav.push).not.toHaveBeenCalled();
  });

  it("counts a draft attachment as an unsaved change", async () => {
    renderInApp(<ProjectForm mode="create" />);
    const unloads = () => {
      const event = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(unloads()).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Add attachment" }));
    const dialog = await screen.findByRole("dialog");
    type(within(dialog).getByLabelText("Address (https://)"), "https://a.test");
    fireEvent.click(within(dialog).getByRole("button", { name: "Add" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(unloads()).toBe(true);
  });

  it("signs a cover upload on a new project without a project id, and on a saved one with it", async () => {
    act_.sign.mockResolvedValue({ ok: false, code: "STORAGE_UNAVAILABLE" });
    const pick = () =>
      fireEvent.change(screen.getAllByTestId("upload-input")[0] as HTMLElement, {
        target: { files: [new File([new Uint8Array(3)], "c.png", { type: "image/png" })] },
      });
    const { unmount } = renderInApp(<ProjectForm mode="create" />);
    pick();
    await waitFor(() => expect(act_.sign).toHaveBeenCalledTimes(1));
    expect(act_.sign).toHaveBeenLastCalledWith({
      contentType: "image/png",
      size: 3,
      purpose: "hero",
    });
    unmount();
    renderInApp(
      <ProjectForm
        mode="edit"
        projectId="p-9"
        initial={toFormValues(projectDetail({ id: "p-9" }))}
      />,
    );
    pick();
    await waitFor(() => expect(act_.sign).toHaveBeenCalledTimes(2));
    expect(act_.sign).toHaveBeenLastCalledWith({
      contentType: "image/png",
      size: 3,
      purpose: "hero",
      projectId: "p-9",
    });
  });

  it("blocks Create while the cover is uploading, then sends the uploaded URL", async () => {
    act_.create.mockResolvedValue({ ok: true, id: "p-1" });
    act_.sign.mockResolvedValue({
      ok: true,
      uploadUrl: "https://storage.googleapis.com/b/u/1/c.png?sig",
      headers: {},
      fileUrl: "https://storage.googleapis.com/b/u/1/c.png",
    });
    let finish: (v: unknown) => void = () => {};
    put.putFile.mockImplementation(() => new Promise((resolve) => (finish = resolve)));
    renderInApp(<ProjectForm mode="create" />);
    type(title(), "T");
    fireEvent.change(screen.getAllByTestId("upload-input")[0] as HTMLElement, {
      target: { files: [new File([new Uint8Array(3)], "c.png", { type: "image/png" })] },
    });
    const create = await screen.findByRole("button", { name: "Create project" });
    await waitFor(() => expect(create).toBeDisabled());
    expect(screen.getByText(/A file is still uploading/)).toBeVisible();
    fireEvent.submit(create.closest("form") as HTMLFormElement);
    expect(act_.create).not.toHaveBeenCalled();
    await act(async () => finish({ ok: true }));
    await waitFor(() => expect(create).toBeEnabled());
    fireEvent.click(create);
    await waitFor(() => expect(act_.create).toHaveBeenCalled());
    expect(act_.create.mock.calls[0]?.[0]).toMatchObject({
      heroImageUrl: "https://storage.googleapis.com/b/u/1/c.png",
    });
  });

  it("offers the cover upload on a new project too, and on a saved one", () => {
    const { unmount } = renderInApp(<ProjectForm mode="create" />);
    expect(screen.getByRole("button", { name: "Upload an image" })).toBeVisible();
    unmount();
    renderInApp(
      <ProjectForm
        mode="edit"
        projectId="p-9"
        initial={toFormValues(projectDetail({ id: "p-9" }))}
      />,
    );
    expect(screen.getByRole("button", { name: "Upload an image" })).toBeVisible();
  });

  it("labels the form in Russian", () => {
    renderInApp(<ProjectForm mode="create" />, "ru");
    expect(screen.getByRole("heading", { level: 1, name: "Новый проект" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Создать проект" })).toBeVisible();
  });
});

describe("ProjectForm, edit", () => {
  const project = projectDetail({ id: "p-9", title: "EcoRoute", isDraft: true });
  const show = () =>
    renderInApp(<ProjectForm mode="edit" projectId="p-9" initial={toFormValues(project)} />);

  it("starts from the stored values and offers Save, Cancel and Delete", () => {
    show();
    expect(title()).toHaveValue("EcoRoute");
    expect(screen.getByRole("button", { name: "Save changes" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Delete project" })).toBeVisible();
    expect(screen.getByText(/This project is a draft/)).toBeVisible();
  });

  it("publishes a draft from the form: the body carries isDraft false", async () => {
    act_.update.mockResolvedValue({ ok: true, id: "p-9" });
    show();
    fireEvent.click(screen.getByRole("button", { name: "Publish this draft" }));
    save("Save changes");
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/projects/p-9?flash=saved"));
    expect(act_.update).toHaveBeenCalledWith("p-9", expect.objectContaining({ isDraft: false }));
  });

  it("locks the fields while a save is in flight, so nothing typed then is lost (GF-QA-002)", async () => {
    let finish: (value: { ok: true; id: string }) => void = () => {};
    act_.update.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    show();
    save("Save changes");
    await waitFor(() => expect(title()).toBeDisabled());
    expect(screen.getByRole("textbox", { name: /^Summary/ })).toBeDisabled();
    // The description is a contenteditable: the fieldset cannot disable it, the form must.
    expect(screen.getByRole("textbox", { name: /^Description/ })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await act(async () => finish({ ok: true, id: "p-9" }));
    expect(nav.push).toHaveBeenCalledWith("/projects/p-9?flash=saved");
  });

  it("unlocks the fields when the save fails", async () => {
    act_.update.mockResolvedValue({ ok: false, code: "SERVER_ERROR" });
    show();
    save("Save changes");
    await screen.findByRole("alert");
    // The failure shows before `saving` is reset in `finally`: wait for the unlock.
    await waitFor(() => expect(title()).toBeEnabled());
  });

  it("shows the API's 404 for a project that is not the caller's", async () => {
    act_.update.mockResolvedValue({ ok: false, code: "NOT_FOUND" });
    show();
    save("Save changes");
    expect(await screen.findByText(/no longer exists, or it is not yours/)).toBeVisible();
    expect(nav.push).not.toHaveBeenCalled();
  });

  it("goes back to the project on Cancel", () => {
    show();
    save("Cancel");
    expect(nav.push).toHaveBeenCalledWith("/projects/p-9");
  });

  it("deletes after a confirmation that names the project, and Cancel has the focus", async () => {
    act_.del.mockResolvedValue({ ok: true });
    show();
    fireEvent.click(screen.getByRole("button", { name: "Delete project" }));
    const dialog = await screen.findByRole("dialog", { name: "Delete “EcoRoute”?" });
    await waitFor(() =>
      expect(within(dialog).getByRole("button", { name: "Cancel" })).toHaveFocus(),
    );
    expect(act_.del).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete project" }));
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/projects?flash=deleted"));
    expect(act_.del).toHaveBeenCalledWith("p-9");
  });

  it("does not warn about unsaved edits once the project is deleted", async () => {
    act_.del.mockResolvedValue({ ok: true });
    show();
    type(title(), "EcoRoute 2");
    const unloads = () => {
      const event = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(unloads()).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Delete project" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete project" }));
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/projects?flash=deleted"));
    await waitFor(() => expect(unloads()).toBe(false));
  });

  it("does not call a 404 a success: the dialog stays open and says the project is gone", async () => {
    act_.del.mockResolvedValue({ ok: false, code: "NOT_FOUND" });
    show();
    fireEvent.click(screen.getByRole("button", { name: "Delete project" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete project" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "no longer exists, or it is not yours",
    );
    expect(nav.push).not.toHaveBeenCalled();
  });

  it("keeps the dialog open with an error when the delete fails", async () => {
    act_.del.mockResolvedValue({ ok: false, code: "API_UNREACHABLE" });
    show();
    fireEvent.click(screen.getByRole("button", { name: "Delete project" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete project" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Could not delete");
    expect(nav.push).not.toHaveBeenCalled();
  });

  it("cancelling the dialog deletes nothing", async () => {
    show();
    fireEvent.click(screen.getByRole("button", { name: "Delete project" }));
    const dialog = await screen.findByRole("dialog");
    await act(async () => fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" })));
    expect(act_.del).not.toHaveBeenCalled();
  });
});
