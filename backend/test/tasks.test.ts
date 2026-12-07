import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const prisma = vi.hoisted(() => ({
  task: { findFirst: vi.fn(), update: vi.fn(), create: vi.fn() },
  project: { findFirst: vi.fn() },
}));
vi.mock("../src/db.js", () => ({ prisma }));

const { app } = await import("../src/app.js");
const { createToken } = await import("../src/auth.js");

const employeeToken = createToken({ id: 3, role: "EMPLOYEE" });
const projectManagerToken = createToken({ id: 7, role: "PROJECT_MANAGER" });
const companyManagerToken = createToken({ id: 1, role: "COMPANY_MANAGER" });

function updatedTask(assignedToId: number, status: string) {
  return {
    id: 5,
    title: "Oblikovanje pregleda projekta",
    description: null,
    instructions: null,
    status,
    priority: "HIGH",
    deadline: null,
    projectId: 2,
    assignedToId,
    project: { name: "Prenova spletne strani" },
    assignedTo: { name: "Ana Novak" },
    timeEntries: [],
  };
}

function patchStatus(id: string, token: string) {
  return request(app).patch(`/api/tasks/${id}/status`).set("Authorization", `Bearer ${token}`);
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe("PATCH /api/tasks/:id/status", () => {
  it("brez žetona vrne 401", async () => {
    const response = await request(app).patch("/api/tasks/5/status").send({ status: "DONE" });
    expect(response.status).toBe(401);
    expect(prisma.task.update).not.toHaveBeenCalled();
  });

  it("zavrne neveljaven, manjkajoč ali slovensko označen status", async () => {
    for (const body of [{ status: "ARHIVIRANO" }, {}, { status: "V teku" }]) {
      const response = await patchStatus("5", employeeToken).send(body);
      expect(response.status).toBe(400);
    }
    expect(prisma.task.findFirst).not.toHaveBeenCalled();
    expect(prisma.task.update).not.toHaveBeenCalled();
  });

  it("zavrne neštevilčen ID naloge", async () => {
    const response = await patchStatus("abc", employeeToken).send({ status: "DONE" });
    expect(response.status).toBe(400);
    expect(prisma.task.update).not.toHaveBeenCalled();
  });

  it("nalogo, ki ne obstaja ali je uporabnik ne vidi, zavrne kot neobstoječo", async () => {
    prisma.task.findFirst.mockResolvedValue(null);
    const response = await patchStatus("5", employeeToken).send({ status: "DONE" });
    expect(response.status).toBe(404);
    expect(response.body.message).toEqual(expect.any(String));
    expect(prisma.task.findFirst).toHaveBeenCalledWith({ where: { id: 5, project: { members: { some: { userId: 3 } } } } });
    expect(prisma.task.update).not.toHaveBeenCalled();
  });

  it("zavrne spremembo naloge, dodeljene drugemu uporabniku", async () => {
    prisma.task.findFirst.mockResolvedValue({ id: 5, assignedToId: 9 });
    const response = await patchStatus("5", employeeToken).send({ status: "DONE" });
    expect(response.status).toBe(403);
    expect(prisma.task.update).not.toHaveBeenCalled();
  });

  it("zavrne spremembo nedodeljene naloge", async () => {
    prisma.task.findFirst.mockResolvedValue({ id: 5, assignedToId: null });
    const response = await patchStatus("5", employeeToken).send({ status: "DONE" });
    expect(response.status).toBe(403);
    expect(prisma.task.update).not.toHaveBeenCalled();
  });

  it("vodji podjetja, ki mu naloga ni dodeljena, zavrne spremembo", async () => {
    prisma.task.findFirst.mockResolvedValue({ id: 5, assignedToId: 3 });
    const response = await patchStatus("5", companyManagerToken).send({ status: "DONE" });
    expect(response.status).toBe(403);
    expect(prisma.task.findFirst).toHaveBeenCalledWith({ where: { id: 5 } });
    expect(prisma.task.update).not.toHaveBeenCalled();
  });

  it("shrani nov status naloge, dodeljene prijavljenemu uporabniku", async () => {
    prisma.task.findFirst.mockResolvedValue({ id: 5, assignedToId: 3 });
    prisma.task.update.mockResolvedValue(updatedTask(3, "IN_PROGRESS"));
    const response = await patchStatus("5", employeeToken).send({ status: "IN_PROGRESS" });
    expect(response.status).toBe(200);
    expect(prisma.task.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 5 }, data: { status: "IN_PROGRESS" } }));
    expect(response.body).toMatchObject({ id: "WIT-005", databaseId: 5, status: "V teku", assigneeId: "3", name: "Ana Novak" });
  });

  it("vodja projekta lahko spremeni status svoje naloge", async () => {
    prisma.task.findFirst.mockResolvedValue({ id: 5, assignedToId: 7 });
    prisma.task.update.mockResolvedValue(updatedTask(7, "DONE"));
    const response = await patchStatus("5", projectManagerToken).send({ status: "DONE" });
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ status: "Opravljeno", assigneeId: "7" });
  });
});

const project = { id: 1, managerId: 7, members: [{ userId: 7 }, { userId: 2 }, { userId: 3 }] };
const newTask = {
  projectId: 1,
  title: "  Priprava kontrolnega seznama ",
  description: "",
  instructions: "Preverite kontrast barv in velikost pisave.",
  deadline: "2026-12-20",
  assignedToId: 2,
  priority: "HIGH",
  status: "TODO",
};

function createdTask(priority: string, status: string) {
  return {
    id: 9,
    title: "Priprava kontrolnega seznama",
    description: null,
    instructions: "Preverite kontrast barv in velikost pisave.",
    status,
    priority,
    deadline: new Date("2026-12-20T12:00:00Z"),
    projectId: 1,
    assignedToId: 2,
    project: { name: "Prenova spletne strani" },
    assignedTo: { name: "Ana Novak" },
    timeEntries: [],
  };
}

function postTask(token: string) {
  return request(app).post("/api/tasks").set("Authorization", `Bearer ${token}`);
}

describe("POST /api/tasks", () => {
  it("brez žetona vrne 401", async () => {
    const response = await request(app).post("/api/tasks").send(newTask);
    expect(response.status).toBe(401);
    expect(prisma.task.create).not.toHaveBeenCalled();
  });

  it("zavrne nalogo brez naslova, navodil, roka ali odgovorne osebe", async () => {
    const bodies = [
      { ...newTask, title: undefined },
      { ...newTask, title: "   " },
      { ...newTask, instructions: undefined },
      { ...newTask, instructions: "   " },
      { ...newTask, deadline: undefined },
      { ...newTask, assignedToId: undefined },
    ];
    for (const body of bodies) {
      const response = await postTask(projectManagerToken).send(body);
      expect(response.status).toBe(400);
    }
    expect(prisma.project.findFirst).not.toHaveBeenCalled();
    expect(prisma.task.create).not.toHaveBeenCalled();
  });

  it("zavrne neveljaven rok, prioriteto, stanje ali projekt", async () => {
    const bodies = [
      { ...newTask, deadline: "2026-02-30" },
      { ...newTask, deadline: "20. 12. 2026" },
      { ...newTask, priority: "Srednja" },
      { ...newTask, status: "ARHIVIRANO" },
      { ...newTask, projectId: "abc" },
    ];
    for (const body of bodies) {
      const response = await postTask(projectManagerToken).send(body);
      expect(response.status).toBe(400);
    }
    expect(prisma.project.findFirst).not.toHaveBeenCalled();
    expect(prisma.task.create).not.toHaveBeenCalled();
  });

  it("projekt, ki ne obstaja ali ga uporabnik ne vidi, zavrne kot neobstoječ", async () => {
    prisma.project.findFirst.mockResolvedValue(null);
    const response = await postTask(projectManagerToken).send(newTask);
    expect(response.status).toBe(404);
    expect(prisma.project.findFirst).toHaveBeenCalledWith({ where: { id: 1, OR: [{ managerId: 7 }, { members: { some: { userId: 7 } } }] }, include: { members: true } });
    expect(prisma.task.create).not.toHaveBeenCalled();
  });

  it("zavrne dodajanje v projekt, ki ga vodi drug vodja projekta", async () => {
    prisma.project.findFirst.mockResolvedValue({ ...project, managerId: 8 });
    const response = await postTask(projectManagerToken).send(newTask);
    expect(response.status).toBe(403);
    expect(prisma.task.create).not.toHaveBeenCalled();
  });

  it("zaposlenemu, ki je član projekta, zavrne dodajanje", async () => {
    prisma.project.findFirst.mockResolvedValue(project);
    const response = await postTask(employeeToken).send(newTask);
    expect(response.status).toBe(403);
    expect(prisma.task.create).not.toHaveBeenCalled();
  });

  it("vodji podjetja, ki projekta ne vodi, zavrne dodajanje", async () => {
    prisma.project.findFirst.mockResolvedValue(project);
    const response = await postTask(companyManagerToken).send(newTask);
    expect(response.status).toBe(403);
    expect(prisma.project.findFirst).toHaveBeenCalledWith({ where: { id: 1 }, include: { members: true } });
    expect(prisma.task.create).not.toHaveBeenCalled();
  });

  it("zavrne odgovorno osebo, ki ni član projekta", async () => {
    prisma.project.findFirst.mockResolvedValue(project);
    const response = await postTask(projectManagerToken).send({ ...newTask, assignedToId: 4 });
    expect(response.status).toBe(400);
    expect(prisma.task.create).not.toHaveBeenCalled();
  });

  it("vodja projekta ustvari nalogo v projektu, ki ga vodi", async () => {
    prisma.project.findFirst.mockResolvedValue(project);
    prisma.task.create.mockResolvedValue(createdTask("HIGH", "TODO"));
    const response = await postTask(projectManagerToken).send(newTask);
    expect(response.status).toBe(201);
    expect(prisma.task.create).toHaveBeenCalledWith({
      data: {
        title: "Priprava kontrolnega seznama",
        description: null,
        instructions: "Preverite kontrast barv in velikost pisave.",
        deadline: new Date("2026-12-20T12:00:00Z"),
        priority: "HIGH",
        status: "TODO",
        projectId: 1,
        assignedToId: 2,
        createdById: 7,
      },
      include: { project: true, assignedTo: true, timeEntries: true },
    });
    expect(response.body).toMatchObject({ databaseId: 9, title: "Priprava kontrolnega seznama", instructions: "Preverite kontrast barv in velikost pisave.", status: "Za opraviti", priority: "Visoka", assigneeId: "2" });
  });

  it("brez prioritete in stanja uporabi privzeti vrednosti", async () => {
    prisma.project.findFirst.mockResolvedValue(project);
    prisma.task.create.mockResolvedValue(createdTask("MEDIUM", "TODO"));
    const response = await postTask(projectManagerToken).send({ ...newTask, priority: undefined, status: undefined });
    expect(response.status).toBe(201);
    expect(prisma.task.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ priority: "MEDIUM", status: "TODO" }) }));
    expect(response.body).toMatchObject({ priority: "Srednja", status: "Za opraviti" });
  });
});
