"use client";

import { useActionState, useState } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, Pencil, Plus, Trash2 } from "lucide-react";
import { Badge, Button, Field, Input, Textarea } from "@/components/ui";
import { ActionButton, FormMessage, submitKeepingValues } from "@/components/client";
import { fromLocalInputValue, LocalDateTime, toLocalInputValue } from "@/components/local-time";
import { saveTicketTypeAction, ticketTypeCommandAction } from "./actions";

export interface TicketRow {
  id: string;
  name: string;
  description: string | null;
  capacity: number | null;
  salesStartAt: Date | null;
  salesEndAt: Date | null;
  requireApproval: boolean;
  hiddenAt: Date | null;
  going: number;
  registrations: number;
}

function TicketForm({ eventId, ticket, onDone }: { eventId: string; ticket: TicketRow | null; onDone: () => void }) {
  const [state, action, pending] = useActionState(
    async (prev: Awaited<ReturnType<typeof saveTicketTypeAction>> | null, fd: FormData) => {
      // datetime-local is the browser's local time; the server stores an instant.
      fd.set("salesStartAt", fromLocalInputValue(String(fd.get("salesStartLocal") ?? "")));
      fd.set("salesEndAt", fromLocalInputValue(String(fd.get("salesEndLocal") ?? "")));
      const result = await saveTicketTypeAction(eventId, ticket?.id ?? null, prev, fd);
      if (result.ok) onDone();
      return result;
    },
    null,
  );
  const id = ticket?.id ?? "new";
  return (
    <form onSubmit={submitKeepingValues(action)} className="space-y-4 rounded-lg border border-line bg-surface p-4">
      <FormMessage state={state?.ok ? null : state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Ticket name" htmlFor={`t-name-${id}`}>
          <Input id={`t-name-${id}`} name="name" required maxLength={80} defaultValue={ticket?.name ?? ""} />
        </Field>
        <Field label="Capacity" htmlFor={`t-cap-${id}`} hint="Blank for no limit. Only Going guests count.">
          <Input id={`t-cap-${id}`} name="capacity" type="number" min={1} max={100000} defaultValue={ticket?.capacity ?? ""} />
        </Field>
      </div>
      <Field label="Description (optional)" htmlFor={`t-desc-${id}`}>
        <Textarea id={`t-desc-${id}`} name="description" rows={2} maxLength={500} defaultValue={ticket?.description ?? ""} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Sales start (optional)" htmlFor={`t-start-${id}`} hint="In your time zone.">
          <Input id={`t-start-${id}`} name="salesStartLocal" type="datetime-local" defaultValue={toLocalInputValue(ticket?.salesStartAt)} />
        </Field>
        <Field label="Sales end (optional)" htmlFor={`t-end-${id}`} hint="Registration on this ticket closes at this time.">
          <Input id={`t-end-${id}`} name="salesEndLocal" type="datetime-local" defaultValue={toLocalInputValue(ticket?.salesEndAt)} />
        </Field>
      </div>
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" name="requireApproval" defaultChecked={ticket?.requireApproval ?? false} className="mt-0.5 size-4 accent-brand" />
        <span>
          <span className="font-medium">Require approval</span>
          <span className="block text-muted">Guests on this ticket are Pending until you approve them.</span>
        </span>
      </label>
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : ticket ? "Save ticket" : "Add ticket"}</Button>
        <Button type="button" variant="secondary" onClick={onDone}>Cancel</Button>
      </div>
    </form>
  );
}

export function TicketTypes({ eventId, tickets }: { eventId: string; tickets: TicketRow[] }) {
  const [editing, setEditing] = useState<string | null>(null);
  const visible = tickets.filter((t) => !t.hiddenAt).length;
  const cmd = (t: TicketRow, c: "up" | "down" | "hide" | "show" | "delete") => () => ticketTypeCommandAction(eventId, t.id, c);

  return (
    <div className="space-y-3">
      <ul className="space-y-3">
        {tickets.map((t, i) => (
          <li key={t.id} className="rounded-lg border border-line p-4">
            {editing === t.id ? (
              <TicketForm eventId={eventId} ticket={t} onDone={() => setEditing(null)} />
            ) : (
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">{t.name}</p>
                    {t.requireApproval && <Badge tone="warn">Requires approval</Badge>}
                    {t.hiddenAt && <Badge>Hidden</Badge>}
                  </div>
                  {t.description && <p className="text-sm text-muted">{t.description}</p>}
                  <p className="text-sm text-muted">
                    {t.capacity ? `${t.going} of ${t.capacity} going` : `${t.going} going`}
                    {t.salesStartAt && <> · Sales start <LocalDateTime value={t.salesStartAt} /></>}
                    {t.salesEndAt && <> · Sales end <LocalDateTime value={t.salesEndAt} /></>}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1">
                  <ActionButton variant="ghost" action={cmd(t, "up")} disabled={i === 0} aria-label={`Move ${t.name} up`}>
                    <ArrowUp className="size-4" aria-hidden />
                  </ActionButton>
                  <ActionButton variant="ghost" action={cmd(t, "down")} disabled={i === tickets.length - 1} aria-label={`Move ${t.name} down`}>
                    <ArrowDown className="size-4" aria-hidden />
                  </ActionButton>
                  <Button variant="ghost" onClick={() => setEditing(t.id)} aria-label={`Edit ${t.name}`}>
                    <Pencil className="size-4" aria-hidden />
                  </Button>
                  {t.hiddenAt ? (
                    <ActionButton variant="ghost" action={cmd(t, "show")} aria-label={`Show ${t.name}`}>
                      <Eye className="size-4" aria-hidden />
                    </ActionButton>
                  ) : (
                    <ActionButton variant="ghost" action={cmd(t, "hide")} disabled={visible <= 1} aria-label={`Hide ${t.name}`}>
                      <EyeOff className="size-4" aria-hidden />
                    </ActionButton>
                  )}
                  {t.registrations === 0 && (
                    <ActionButton
                      variant="ghost"
                      action={cmd(t, "delete")}
                      disabled={!t.hiddenAt && visible <= 1}
                      confirm={`Delete the ticket type "${t.name}"?`}
                      aria-label={`Delete ${t.name}`}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </ActionButton>
                  )}
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
      {editing === "new" ? (
        <TicketForm eventId={eventId} ticket={null} onDone={() => setEditing(null)} />
      ) : (
        <Button variant="secondary" onClick={() => setEditing("new")}>
          <Plus className="size-4" aria-hidden /> Add ticket type
        </Button>
      )}
      <p className="text-xs text-muted">
        All tickets are free. With one ticket type, guests do not see its name. A ticket with registrations can be hidden but not deleted.
      </p>
    </div>
  );
}
