import { useState } from "react";
import type { FormEvent } from "react";
import { Check } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useAppData } from "../../context/DataContext";
import type { PreviewAction } from "../../types/preview";
import type { Task } from "../../types/ui";
import UploadField from "../common/UploadField";

export default function TaskForm({ action, onClose }: { action: PreviewAction; onClose: () => void }) {
  const { user } = useAuth();
  const { data, createTask } = useAppData();
  const [projectId, setProjectId] = useState("");
  const [error, setError] = useState("");
  const projects = data.projects.filter((project) => project.managerId === user?.id);
  const project =
    projects.find((item) => item.id === projectId) ||
    projects.find((item) => item.id === action.project?.id) ||
    projects[0];

  if (!project) {
    return (
      <>
        <p className="preview-intro">Naloge dodaja vodja projekta. Ne vodite nobenega projekta.</p>
        <footer className="dialog-footer">
          <button type="button" className="ui-button" onClick={onClose}>
            Zapri
          </button>
        </footer>
      </>
    );
  }

  const members = data.people.filter((person) => project.memberIds.includes(person.id));
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? "");
    try {
      await createTask({
        projectId: project.id,
        title: value("title"),
        description: value("description"),
        instructions: value("instructions"),
        deadline: value("deadline"),
        assigneeId: value("assignee"),
        priority: value("priority") as Task["priority"],
        status: value("status") as Task["status"],
      });
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Naloge ni bilo mogoče shraniti.");
    }
  };

  return (
    <form className="preview-form" noValidate onSubmit={(event) => void submit(event)}>
      <div className="preview-form-fields">
        <label>
          Naslov naloge
          <input name="title" placeholder="Kaj je treba opraviti?" />
        </label>
        <label>
          Opis
          <textarea name="description" rows={3} placeholder="Dodajte nekaj pojasnil za ekipo …" />
        </label>
        <div className="form-grid">
          <label>
            Projekt
            <select name="project" value={project.id} onChange={(event) => setProjectId(event.target.value)}>
              {projects.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Dodeljeno
            <select key={project.id} name="assignee" defaultValue="">
              <option value="">Izberite odgovorno osebo</option>
              {members.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="form-grid">
          <label>
            Prioriteta
            <select name="priority" defaultValue="Srednja">
              <option>Nizka</option>
              <option>Srednja</option>
              <option>Visoka</option>
            </select>
          </label>
          <label>
            Rok
            <input name="deadline" type="date" />
          </label>
        </div>
        <label>
          Stanje
          <select name="status" defaultValue={action.status || "Za opraviti"}>
            <option>Za opraviti</option>
            <option>V teku</option>
            <option>Opravljeno</option>
          </select>
        </label>
        <label>
          Navodila za delo
          <textarea
            name="instructions"
            rows={3}
            placeholder="Referenčna gradiva, opombe za predajo ali naslednji koraki …"
          />
        </label>
        <UploadField />
        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}
      </div>
      <footer className="dialog-footer">
        <button type="button" className="ui-button" onClick={onClose}>
          Prekliči
        </button>
        <button type="submit" className="ui-button primary">
          <Check size={15} />
          Potrdi
        </button>
      </footer>
    </form>
  );
}
