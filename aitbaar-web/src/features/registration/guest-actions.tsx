"use client";

import { useActionState, useId, useRef, useState } from "react";
import { Check, Pencil, UserRound, X } from "lucide-react";
import { Badge, Button, Field, Input, NewTabHint, Notice, Select } from "@/components/ui";
import { ActionButton, FormMessage, submitKeepingValues } from "@/components/client";
import { LocalDateTime } from "@/components/local-time";
import { answerText, type StoredAnswer } from "@/lib/registration/answers";
import { STATUS_TONE, statusText, type GuestStatus } from "@/lib/registration/state";
import { approveAllPendingAction, changeGuestStatusAction, updateGuestDetailsAction } from "./actions";

export interface GuestDetail {
  id: string;
  registrationId: string;
  status: GuestStatus;
  notGoingReason: "DECLINED" | "CANCELLED" | null;
  source: "IMPORT" | "FORM";
  createdAt: Date;
  ticketName: string | null;
  name: string;
  email: string;
  phone: string | null;
  organization: string | null;
  role: string | null;
  answers: StoredAnswer[];
  /** Question ids still on the form; answers to other ids belong to deleted questions. */
  currentQuestionIds: string[];
  daysAttended: number;
  totalDays: number;
  certificates: number;
}

/** Approve / Decline for pending and waitlisted guests. */
export function DecisionButtons({ eventId, guest }: { eventId: string; guest: Pick<GuestDetail, "id" | "status" | "name"> }) {
  if (guest.status !== "PENDING" && guest.status !== "WAITLIST") return null;
  return (
    <div className="flex flex-wrap gap-1">
      <ActionButton variant="secondary" action={() => changeGuestStatusAction(eventId, guest.id, "GOING")} aria-label={`Approve ${guest.name}`}>
        <Check className="size-4" aria-hidden /> Approve
      </ActionButton>
      <ActionButton
        variant="ghost"
        action={() => changeGuestStatusAction(eventId, guest.id, "NOT_GOING", "DECLINED")}
        aria-label={`Decline ${guest.name}`}
      >
        <X className="size-4" aria-hidden /> Decline
      </ActionButton>
    </div>
  );
}

const CHANGE_OPTIONS = [
  { value: "GOING", label: "Going" },
  { value: "PENDING", label: "Pending" },
  { value: "WAITLIST", label: "Waitlist" },
  { value: "NOT_GOING:DECLINED", label: "Not going (declined)" },
  { value: "NOT_GOING:CANCELLED", label: "Not going (cancelled)" },
] as const;

export function GuestDetailButton({ eventId, guest }: { eventId: string; guest: GuestDetail }) {
  const ref = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const current = guest.status === "NOT_GOING" ? `NOT_GOING:${guest.notGoingReason ?? "DECLINED"}` : guest.status;
  const [choice, setChoice] = useState<string>(current);
  const [to, reason] = choice.split(":") as [GuestStatus, "DECLINED" | "CANCELLED" | undefined];
  const liveQuestions = new Set(guest.currentQuestionIds);
  const answers = guest.answers;

  return (
    <>
      <Button ref={triggerRef} variant="ghost" onClick={() => ref.current?.showModal()} aria-label={`Inspect ${guest.name}`}>
        <UserRound className="size-4" aria-hidden /> Inspect
      </Button>
      <dialog
        ref={ref}
        aria-labelledby={titleId}
        onClose={() => triggerRef.current?.focus()}
        onClick={(e) => {
          if (e.target === ref.current) ref.current?.close();
        }}
        className="aitbaar-card-shadow-lg my-0 mr-0 ml-auto h-dvh max-h-dvh w-[min(28rem,96vw)] rounded-none border-l border-line bg-white p-0 backdrop:bg-slate-950/35 backdrop:backdrop-blur-[2px] sm:rounded-l-2xl"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-start justify-between gap-3 border-b border-line bg-surface/60 px-5 py-4">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold tracking-[0.12em] text-brand uppercase">Attendee inspect</p>
              <h2 id={titleId} className="mt-0.5 truncate text-base font-bold text-ink">{guest.name}</h2>
              <p className="truncate text-xs text-muted">{guest.email}</p>
            </div>
            <Button type="button" variant="ghost" aria-label="Close" onClick={() => ref.current?.close()}>
              <X className="size-4" aria-hidden />
            </Button>
          </div>
          <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 text-left text-sm">
            <div className="flex flex-wrap gap-2">
              <Badge tone={STATUS_TONE[guest.status]} dot>{statusText(guest.status, guest.notGoingReason)}</Badge>
              {guest.ticketName && <Badge>{guest.ticketName}</Badge>}
              <Badge>{guest.source === "FORM" ? "Registration form" : "CSV import"}</Badge>
            </div>

            <div className="grid grid-cols-2 divide-x divide-line overflow-hidden rounded-xl border border-line bg-surface/50">
              <div className="px-3.5 py-2.5">
                <p className="text-[10px] font-semibold tracking-wider text-muted uppercase">Attendance</p>
                <p className="mt-0.5 text-sm font-bold tabular-nums text-ink">
                  {guest.totalDays > 1 ? `${guest.daysAttended} / ${guest.totalDays} days` : guest.daysAttended > 0 ? "Present" : "Not checked in"}
                </p>
              </div>
              <div className="px-3.5 py-2.5">
                <p className="text-[10px] font-semibold tracking-wider text-muted uppercase">Certificates</p>
                <p className="mt-0.5 text-sm font-bold tabular-nums text-ink">
                  {guest.certificates} issued
                </p>
              </div>
            </div>

            <dl className="space-y-3 text-left">
              {guest.phone && (
                <div>
                  <dt className="text-xs font-medium tracking-wider text-muted uppercase">Phone</dt>
                  <dd className="mt-1 text-ink">{guest.phone}</dd>
                </div>
              )}
              {guest.organization && (
                <div>
                  <dt className="text-xs font-medium tracking-wider text-muted uppercase">Organization</dt>
                  <dd className="mt-1 text-ink">{guest.organization}</dd>
                </div>
              )}
              {guest.role && (
                <div>
                  <dt className="text-xs font-medium tracking-wider text-muted uppercase">Role</dt>
                  <dd className="mt-1 text-ink">{guest.role}</dd>
                </div>
              )}
              <div>
                <dt className="text-xs font-medium tracking-wider text-muted uppercase">Registered</dt>
                <dd className="mt-1 text-ink">
                  <LocalDateTime value={guest.createdAt} />
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium tracking-wider text-muted uppercase">Registration ID</dt>
                <dd className="mt-1 font-mono text-xs text-muted">{guest.registrationId}</dd>
              </div>
            </dl>

          <section aria-label="Answers" className="border-t border-line pt-4">
            <h3 className="mb-3 text-sm font-semibold">Answers</h3>
            {answers.length === 0 ? (
              <p className="text-sm text-muted">No answers.</p>
            ) : (
              <dl className="space-y-3 text-left">
                {answers.map((a) => (
                  <div key={a.questionId}>
                    <dt className="text-xs font-medium text-muted uppercase tracking-wider">
                      {a.label}
                      {!liveQuestions.has(a.questionId) && <span className="ml-1 text-xs normal-case">(deleted question)</span>}
                    </dt>
                    <dd className="mt-1 break-words whitespace-pre-line text-ink">
                      {typeof a.value === "string" && /^https?:\/\//.test(a.value) ? (
                        <a href={a.value} target="_blank" rel="noreferrer noopener nofollow" className="text-brand underline">
                          {a.value}
                          <NewTabHint />
                        </a>
                      ) : (
                        answerText(a.value)
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </section>

          <GuestDetailsForm eventId={eventId} guest={guest} />
          <section aria-label="Status" className="space-y-2 border-t border-line pt-4">
            <h3 className="font-semibold">Change status</h3>
            {guest.certificates > 0 && guest.status === "GOING" ? (
              <Notice>This guest has certificates, so they stay Going.</Notice>
            ) : (
              <div className="flex flex-wrap items-start gap-2">
                <Select aria-label="New status" value={choice} onChange={(e) => setChoice(e.target.value)} className="w-56">
                  {CHANGE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </Select>
                <ActionButton disabled={choice === current} action={() => changeGuestStatusAction(eventId, guest.id, to, reason)}>
                  Update status
                </ActionButton>
              </div>
            )}
            </section>
          </div>
        </div>
      </dialog>
    </>
  );
}

/** Details as this organizer knows them. Changes apply to this event only; issued certificates keep their printed name. */
function GuestDetailsForm({ eventId, guest }: { eventId: string; guest: GuestDetail }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(updateGuestDetailsAction.bind(null, eventId, guest.id), null);
  const id = (f: string) => `guest-${guest.id}-${f}`;
  if (!open) {
    return (
      <div className="border-t border-line pt-4">
        <Button type="button" variant="secondary" onClick={() => setOpen(true)}>
          <Pencil className="size-4" aria-hidden /> Edit details
        </Button>
      </div>
    );
  }
  return (
    <form
      onSubmit={submitKeepingValues(action)}
      className="space-y-3 border-t border-line pt-4"
    >
      <h3 className="font-semibold">Edit details</h3>
      <FormMessage state={state} />
      <Field label="Name" htmlFor={id("name")}>
        <Input id={id("name")} name="name" defaultValue={guest.name} required maxLength={200} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Phone" htmlFor={id("phone")}>
          <Input id={id("phone")} name="phone" type="tel" defaultValue={guest.phone ?? ""} maxLength={50} />
        </Field>
        <Field label="Organization" htmlFor={id("organization")}>
          <Input id={id("organization")} name="organization" defaultValue={guest.organization ?? ""} maxLength={200} />
        </Field>
      </div>
      <Field label="Role" htmlFor={id("role")}>
        <Input id={id("role")} name="role" defaultValue={guest.role ?? ""} maxLength={100} />
      </Field>
      <p className="text-xs text-muted">Changes apply to this event only. Certificates already issued keep the name they were printed with.</p>
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save details"}</Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
      </div>
    </form>
  );
}

export function ApproveAllButton({ eventId, pending }: { eventId: string; pending: number }) {
  const [message, setMessage] = useState<string | null>(null);
  if (pending === 0 && !message) return null;
  return (
    <div className="flex flex-wrap items-center gap-3">
      {pending > 0 && (
        <ActionButton
          action={() => approveAllPendingAction(eventId)}
          confirm={`Approve all ${pending} pending guest${pending === 1 ? "" : "s"}, as far as capacity allows?`}
          onDone={(s) => setMessage(s.message ?? null)}
        >
          <Check className="size-4" aria-hidden /> Approve all pending
        </ActionButton>
      )}
      {message && (
        <p role="status" className="text-sm text-ok">
          {message}
        </p>
      )}
    </div>
  );
}
