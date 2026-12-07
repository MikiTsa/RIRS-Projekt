import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import KanbanBoard from "../src/components/tasks/KanbanBoard";
import { AuthContext } from "../src/context/AuthContext";
import DataProvider from "../src/context/DataProvider";
import { PreviewContext } from "../src/context/PreviewContext";
import type { AuthUser } from "../src/types/auth";
import type { Task } from "../src/types/ui";

const ana: AuthUser = {
  id: "1",
  name: "Ana Novak",
  firstName: "Ana",
  initials: "AN",
  email: "ana.novak@workit.si",
  roleId: "employee",
  roleLabel: "Zaposleni",
  jobTitle: "Zaposleni",
};

function task(databaseId: number, title: string, status: Task["status"], assigneeId: string | null): Task {
  return {
    id: `WIT-00${databaseId}`,
    databaseId,
    projectId: "1",
    title,
    description: "",
    project: "Prenova spletne strani",
    status,
    priority: "Srednja",
    assignee: assigneeId ? "AN" : "—",
    assigneeId,
    name: assigneeId ? "Ana Novak" : "Nedodeljeno",
    deadline: "—",
    duration: "0 min",
    comments: 0,
  };
}

const bootstrap = {
  projects: [],
  tasks: [
    task(1, "Moja naloga", "Za opraviti", "1"),
    task(2, "Tuja naloga", "V teku", "2"),
    task(4, "Nedodeljena naloga", "Opravljeno", null),
  ],
  people: [],
  timeEntries: [],
  dailyTasks: [],
};

function mockFetch(patchStatus: number, patchBody: unknown) {
  const fetchMock = vi.fn(async (url: string) =>
    url === "/api/bootstrap"
      ? { ok: true, json: async () => bootstrap }
      : { ok: patchStatus < 400, json: async () => patchBody },
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

async function renderBoard() {
  const auth = { user: ana, loading: false, login: async () => {}, register: async () => {}, logout: () => {}, profileImage: undefined, setProfileImage: () => {} };
  render(
    <AuthContext.Provider value={auth}>
      <DataProvider>
        <PreviewContext.Provider value={{ open: vi.fn() }}>
          <KanbanBoard />
        </PreviewContext.Provider>
      </DataProvider>
    </AuthContext.Provider>,
  );
  await screen.findByText("Moja naloga");
}

function column(status: string) {
  return screen.getByRole("heading", { level: 2, name: status }).closest("section") as HTMLElement;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("KanbanBoard", () => {
  it("prikaže stolpce Za opraviti, V teku, Opravljeno in naloge v stolpcu njihovega statusa", async () => {
    mockFetch(200, {});
    await renderBoard();
    expect(screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent)).toEqual(["Za opraviti", "V teku", "Opravljeno"]);
    expect(within(column("Za opraviti")).getByText("Moja naloga")).toBeTruthy();
    expect(within(column("V teku")).getByText("Tuja naloga")).toBeTruthy();
    expect(within(column("Opravljeno")).getByText("Nedodeljena naloga")).toBeTruthy();
  });

  it("premik svoje naloge takoj prikaže kartico v novem stolpcu in shrani status", async () => {
    const fetchMock = mockFetch(200, { ...bootstrap.tasks[0], status: "V teku" });
    await renderBoard();
    fireEvent.change(screen.getByLabelText("Stolpec naloge Moja naloga"), { target: { value: "V teku" } });
    expect(within(column("V teku")).getByText("Moja naloga")).toBeTruthy();
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith("/api/tasks/1/status", expect.objectContaining({ method: "PATCH", body: JSON.stringify({ status: "IN_PROGRESS" }) })),
    );
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("ob neuspešnem shranjevanju vrne kartico v prejšnji stolpec in prikaže napako", async () => {
    mockFetch(403, { message: "Status lahko spremeni le oseba, ki ji je naloga dodeljena." });
    await renderBoard();
    fireEvent.change(screen.getByLabelText("Stolpec naloge Moja naloga"), { target: { value: "Opravljeno" } });
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("Status lahko spremeni le oseba, ki ji je naloga dodeljena.");
    expect(within(column("Za opraviti")).getByText("Moja naloga")).toBeTruthy();
    expect(within(column("Opravljeno")).queryByText("Moja naloga")).toBeNull();
  });

  it("kartica tuje ali nedodeljene naloge nima možnosti premika", async () => {
    mockFetch(200, {});
    await renderBoard();
    for (const title of ["Tuja naloga", "Nedodeljena naloga"]) {
      expect(screen.queryByLabelText(`Stolpec naloge ${title}`)).toBeNull();
      expect(screen.queryByRole("button", { name: `Premakni ${title}` })).toBeNull();
      expect(screen.getByText(title).closest("article")?.getAttribute("draggable")).toBe("false");
    }
    expect(screen.getByLabelText("Stolpec naloge Moja naloga")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Premakni Moja naloga" })).toBeTruthy();
  });
});
