import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const prisma = vi.hoisted(() => ({
  task: { findFirst: vi.fn(), update: vi.fn() },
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
