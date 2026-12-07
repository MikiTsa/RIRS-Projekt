import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import TaskDetails from "../src/components/tasks/TaskDetails";
import { DataContext, emptyData } from "../src/context/DataContext";
import type { Task } from "../src/types/ui";

const task: Task = {
  id: "WIT-009",
  databaseId: 9,
  projectId: "1",
  title: "Priprava kontrolnega seznama",
  description: "Delo na nalogi: Priprava kontrolnega seznama.",
  instructions: "Preverite kontrast barv in velikost pisave.",
  project: "Prenova spletne strani",
  status: "Za opraviti",
  priority: "Visoka",
  assignee: "AN",
  assigneeId: "2",
  name: "Ana Novak",
  deadline: "20. 12. 2026",
  duration: "0 min",
  comments: 0,
};

function renderDetails() {
  const value = { data: emptyData, loading: false, error: "", refresh: vi.fn(), toggleDailyTask: vi.fn(), updateTaskStatus: vi.fn(), createTask: vi.fn() };
  render(
    <DataContext.Provider value={value}>
      <TaskDetails task={task} />
    </DataContext.Provider>,
  );
}

afterEach(() => {
  cleanup();
});

describe("TaskDetails", () => {
  it("prikaže opis in navodila za delo naloge", () => {
    renderDetails();
    expect(screen.getByText("Delo na nalogi: Priprava kontrolnega seznama.")).toBeTruthy();
    expect(screen.getByText("Preverite kontrast barv in velikost pisave.")).toBeTruthy();
    expect(screen.queryByText(/Upoštevajte potrjena projektna izhodišča/)).toBeNull();
  });

  it("rok prikaže brez podvojenega leta", () => {
    renderDetails();
    expect(screen.getByText("Rok").nextElementSibling?.textContent).toBe("20. 12. 2026");
  });
});
