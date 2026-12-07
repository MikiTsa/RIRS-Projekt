import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import KanbanBoard from "../src/components/tasks/KanbanBoard";
import TaskForm from "../src/components/tasks/TaskForm";
import { AuthContext } from "../src/context/AuthContext";
import { useAppData } from "../src/context/DataContext";
import DataProvider from "../src/context/DataProvider";
import { PreviewContext } from "../src/context/PreviewContext";
import type { AuthUser } from "../src/types/auth";
import type { Person, Project, Task } from "../src/types/ui";

function user(id: string, name: string, roleId: AuthUser["roleId"]): AuthUser {
  return { id, name, firstName: name.split(" ")[0], initials: "", email: `${id}@workit.si`, roleId, roleLabel: "", jobTitle: "" };
}

function project(id: string, name: string, managerId: string, memberIds: string[]): Project {
  return { id, name, description: "", status: "V teku", progress: 0, members: [], start: "—", end: "—", tasks: 0, managerId, managerName: "", memberIds };
}

function person(id: string, name: string): Person {
  return { id, name, initials: "", email: `${id}@workit.si`, role: "Zaposleni", projects: "", assigned: 0, completed: 0, hours: "0 min", status: "Aktiven" };
}

function task(databaseId: number, title: string, status: Task["status"]): Task {
  return {
    id: `WIT-00${databaseId}`,
    databaseId,
    projectId: "1",
    title,
    description: "",
    project: "Prenova spletne strani",
    status,
    priority: "Srednja",
    assignee: "AN",
    assigneeId: "2",
    name: "Ana Novak",
    deadline: "—",
    duration: "0 min",
    comments: 0,
  };
}

const luka = user("7", "Luka Kovač", "project-manager");
const ana = user("2", "Ana Novak", "employee");

const bootstrap = {
  projects: [
    project("1", "Prenova spletne strani", "7", ["7", "2"]),
    project("2", "Uvajanje zaposlenih", "7", ["7", "3"]),
    project("3", "Mobilni delovni prostor", "9", ["7", "4"]),
  ],
  tasks: [task(1, "Pregled strukture navigacije", "Za opraviti")],
  people: [person("2", "Ana Novak"), person("4", "Eva Zupan"), person("7", "Luka Kovač"), person("3", "Maja Sever")],
  timeEntries: [],
  dailyTasks: [],
};

function mockFetch(postStatus: number, postBody: unknown) {
  const fetchMock = vi.fn(async (url: string, options?: RequestInit) =>
    url === "/api/tasks" && options?.method === "POST"
      ? { ok: postStatus < 400, json: async () => postBody }
      : { ok: true, json: async () => bootstrap },
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function LoadedPage({ onClose }: { onClose: () => void }) {
  const { data } = useAppData();
  if (!data.tasks.length) return null;
  return (
    <>
      <TaskForm action={{ kind: "task", status: "V teku" }} onClose={onClose} />
      <KanbanBoard />
    </>
  );
}

async function renderForm(authUser: AuthUser) {
  const onClose = vi.fn();
  const auth = { user: authUser, loading: false, login: async () => {}, register: async () => {}, logout: () => {}, profileImage: undefined, setProfileImage: () => {} };
  render(
    <AuthContext.Provider value={auth}>
      <DataProvider>
        <PreviewContext.Provider value={{ open: vi.fn() }}>
          <LoadedPage onClose={onClose} />
        </PreviewContext.Provider>
      </DataProvider>
    </AuthContext.Provider>,
  );
  await screen.findByText("Pregled strukture navigacije");
  return onClose;
}

function options(label: string) {
  return Array.from((screen.getByLabelText(label) as HTMLSelectElement).options, (option) => option.textContent);
}

function column(status: string) {
  return screen.getByRole("heading", { level: 2, name: status }).closest("section") as HTMLElement;
}

function fillForm() {
  fireEvent.change(screen.getByLabelText("Naslov naloge"), { target: { value: "Priprava kontrolnega seznama" } });
  fireEvent.change(screen.getByLabelText("Dodeljeno"), { target: { value: "2" } });
  fireEvent.change(screen.getByLabelText("Prioriteta"), { target: { value: "Visoka" } });
  fireEvent.change(screen.getByLabelText("Rok"), { target: { value: "2026-12-20" } });
  fireEvent.change(screen.getByLabelText("Navodila za delo"), { target: { value: "Preverite kontrast barv in velikost pisave." } });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("TaskForm", () => {
  it("ponudi le projekte, ki jih uporabnik vodi", async () => {
    mockFetch(201, {});
    await renderForm(luka);
    expect(options("Projekt")).toEqual(["Prenova spletne strani", "Uvajanje zaposlenih"]);
  });

  it("za izbrani projekt ponudi le njegove člane", async () => {
    mockFetch(201, {});
    await renderForm(luka);
    expect(options("Dodeljeno")).toEqual(["Izberite odgovorno osebo", "Ana Novak", "Luka Kovač"]);
    fireEvent.change(screen.getByLabelText("Projekt"), { target: { value: "2" } });
    expect(options("Dodeljeno")).toEqual(["Izberite odgovorno osebo", "Luka Kovač", "Maja Sever"]);
  });

  it("uporabniku, ki ne vodi nobenega projekta, namesto polj prikaže sporočilo", async () => {
    mockFetch(201, {});
    await renderForm(ana);
    expect(screen.getByText("Naloge dodaja vodja projekta. Ne vodite nobenega projekta.")).toBeTruthy();
    expect(screen.queryByLabelText("Naslov naloge")).toBeNull();
  });

  it("shrani nalogo, zapre obrazec in jo takoj prikaže na tabli", async () => {
    const fetchMock = mockFetch(201, { ...task(9, "Priprava kontrolnega seznama", "V teku"), priority: "Visoka" });
    const onClose = await renderForm(luka);
    fillForm();
    fireEvent.click(screen.getByRole("button", { name: "Potrdi" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    const [, request] = fetchMock.mock.calls.find(([url]) => url === "/api/tasks") ?? [];
    expect(request?.method).toBe("POST");
    expect(JSON.parse(String(request?.body))).toEqual({
      projectId: 1,
      title: "Priprava kontrolnega seznama",
      description: "",
      instructions: "Preverite kontrast barv in velikost pisave.",
      deadline: "2026-12-20",
      assignedToId: 2,
      priority: "HIGH",
      status: "IN_PROGRESS",
    });
    expect(within(column("V teku")).getByText("Priprava kontrolnega seznama")).toBeTruthy();
  });

  it("ob neuspešnem shranjevanju ostane odprt z vnesenimi podatki in prikaže napako", async () => {
    mockFetch(400, { message: "Odgovorna oseba mora biti član projekta." });
    const onClose = await renderForm(luka);
    fillForm();
    fireEvent.click(screen.getByRole("button", { name: "Potrdi" }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("Odgovorna oseba mora biti član projekta.");
    expect(onClose).not.toHaveBeenCalled();
    expect((screen.getByLabelText("Naslov naloge") as HTMLInputElement).value).toBe("Priprava kontrolnega seznama");
  });
});
