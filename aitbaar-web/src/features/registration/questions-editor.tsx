"use client";

import { useActionState, useState } from "react";
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from "lucide-react";
import { Badge, Button, Field, Input, Select, Textarea } from "@/components/ui";
import { ActionButton, FormMessage, submitKeepingValues } from "@/components/client";
import {
  QUESTION_TYPE_LABEL,
  QUESTION_TYPES,
  SOCIAL_LABEL,
  SOCIAL_PLATFORMS,
  type Question,
  type QuestionType,
  type SocialPlatform,
} from "@/lib/registration/questions";
import { questionCommandAction, saveQuestionAction } from "./actions";

export type QuestionRow = Question & { answers: number };

/** Editable copy of a question's settings, flattened so every type can share one piece of state. */
interface Draft {
  options: string;
  content: "TEXT" | "LINK";
  text: string;
  url: string;
  showBeforeAccept: boolean;
  requireSignature: boolean;
  platform: SocialPlatform;
  min: string;
  max: string;
  integer: boolean;
}

function draftFrom(q: Question | null): Draft {
  const c = (q?.config ?? {}) as Record<string, unknown>;
  return {
    options: Array.isArray(c.options) ? (c.options as string[]).join("\n") : "",
    content: c.content === "LINK" ? "LINK" : "TEXT",
    text: typeof c.text === "string" ? c.text : "",
    url: typeof c.url === "string" ? c.url : "",
    showBeforeAccept: c.showBeforeAccept === true,
    requireSignature: c.requireSignature === true,
    platform: SOCIAL_PLATFORMS.includes(c.platform as SocialPlatform) ? (c.platform as SocialPlatform) : "LINKEDIN",
    min: typeof c.min === "number" ? String(c.min) : "",
    max: typeof c.max === "number" ? String(c.max) : "",
    integer: c.integer === true,
  };
}

function configFor(type: QuestionType, d: Draft): unknown {
  const num = (v: string) => (v.trim() === "" ? null : Number(v));
  switch (type) {
    case "SINGLE_CHOICE":
    case "MULTI_CHOICE":
      return { options: d.options.split("\n").map((o) => o.trim()).filter(Boolean) };
    case "TERMS":
      return d.content === "TEXT"
        ? { content: "TEXT", text: d.text, showBeforeAccept: d.showBeforeAccept, requireSignature: d.requireSignature }
        : { content: "LINK", url: d.url.trim(), requireSignature: d.requireSignature };
    case "SOCIAL":
      return { platform: d.platform };
    case "NUMBER":
      return { min: num(d.min), max: num(d.max), integer: d.integer };
    default:
      return {};
  }
}

function QuestionForm({ eventId, question, onDone }: { eventId: string; question: QuestionRow | null; onDone: () => void }) {
  const [type, setType] = useState<QuestionType>(question?.type ?? "SHORT_TEXT");
  const [d, setD] = useState<Draft>(() => draftFrom(question));
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((prev) => ({ ...prev, [k]: v }));
  const [state, action, pending] = useActionState(
    async (prev: Awaited<ReturnType<typeof saveQuestionAction>> | null, fd: FormData) => {
      const result = await saveQuestionAction(eventId, question?.id ?? null, prev, fd);
      if (result.ok) onDone();
      return result;
    },
    null,
  );
  const id = question?.id ?? "new";
  const typeLocked = Boolean(question && question.answers > 0);

  return (
    <form onSubmit={submitKeepingValues(action)} className="space-y-4 rounded-lg border border-line bg-surface p-4">
      <FormMessage state={state?.ok ? null : state} />
      <input type="hidden" name="config" value={JSON.stringify(configFor(type, d))} />
      <div className="grid gap-4 sm:grid-cols-[1fr_14rem]">
        <Field label="Question" htmlFor={`q-label-${id}`}>
          <Input id={`q-label-${id}`} name="label" required maxLength={200} defaultValue={question?.label ?? ""} />
        </Field>
        <Field label="Type" htmlFor={`q-type-${id}`} hint={typeLocked ? "Locked: guests have answered." : undefined}>
          {/* A disabled select is not submitted, so the locked type is also sent as a hidden field. */}
          <Select id={`q-type-${id}`} name={typeLocked ? undefined : "type"} value={type} disabled={typeLocked} onChange={(e) => setType(e.target.value as QuestionType)}>
            {QUESTION_TYPES.map((t) => (
              <option key={t} value={t}>{QUESTION_TYPE_LABEL[t]}</option>
            ))}
          </Select>
          {typeLocked && <input type="hidden" name="type" value={type} />}
        </Field>
      </div>
      <Field label="Help text (optional)" htmlFor={`q-help-${id}`}>
        <Input id={`q-help-${id}`} name="helpText" maxLength={500} defaultValue={question?.helpText ?? ""} />
      </Field>

      {(type === "SINGLE_CHOICE" || type === "MULTI_CHOICE") && (
        <Field label="Options" htmlFor={`q-opts-${id}`} hint="One option per line, up to 50.">
          <Textarea id={`q-opts-${id}`} rows={4} value={d.options} onChange={(e) => set("options", e.target.value)} />
        </Field>
      )}

      {type === "SOCIAL" && (
        <Field label="Platform" htmlFor={`q-platform-${id}`}>
          <Select id={`q-platform-${id}`} value={d.platform} onChange={(e) => set("platform", e.target.value as SocialPlatform)} className="max-w-60">
            {SOCIAL_PLATFORMS.map((p) => (
              <option key={p} value={p}>{SOCIAL_LABEL[p]}</option>
            ))}
          </Select>
        </Field>
      )}

      {type === "NUMBER" && (
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Minimum (optional)" htmlFor={`q-min-${id}`}>
            <Input id={`q-min-${id}`} type="number" value={d.min} onChange={(e) => set("min", e.target.value)} />
          </Field>
          <Field label="Maximum (optional)" htmlFor={`q-max-${id}`}>
            <Input id={`q-max-${id}`} type="number" value={d.max} onChange={(e) => set("max", e.target.value)} />
          </Field>
          <label className="flex items-center gap-2 self-end pb-2 text-sm">
            <input type="checkbox" checked={d.integer} onChange={(e) => set("integer", e.target.checked)} className="size-4 accent-brand" />
            Whole numbers only
          </label>
        </div>
      )}

      {type === "TERMS" && (
        <fieldset className="space-y-3">
          <legend className="text-sm font-medium">Terms</legend>
          <div role="radiogroup" aria-label="Terms content" className="flex gap-4 text-sm">
            {(["TEXT", "LINK"] as const).map((c) => (
              <label key={c} className="flex items-center gap-2">
                <input
                  type="radio"
                  name={`q-terms-content-${id}`}
                  checked={d.content === c}
                  onChange={() => set("content", c)}
                  className="size-4 accent-brand"
                />
                {c === "TEXT" ? "Write the terms" : "Link to the terms"}
              </label>
            ))}
          </div>
          {d.content === "TEXT" ? (
            <>
              <Textarea aria-label="Terms text" rows={5} maxLength={10000} value={d.text} onChange={(e) => set("text", e.target.value)} />
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={d.showBeforeAccept} onChange={(e) => set("showBeforeAccept", e.target.checked)} className="size-4 accent-brand" />
                Guests must open the terms before accepting
              </label>
            </>
          ) : (
            <Input aria-label="Terms link" type="url" placeholder="https://" value={d.url} onChange={(e) => set("url", e.target.value)} />
          )}
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={d.requireSignature} onChange={(e) => set("requireSignature", e.target.checked)} className="size-4 accent-brand" />
            Ask guests to type their name as a signature
          </label>
        </fieldset>
      )}

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="required" defaultChecked={question?.required ?? false} className="size-4 accent-brand" />
        Required
      </label>
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : question ? "Save question" : "Add question"}</Button>
        <Button type="button" variant="secondary" onClick={onDone}>Cancel</Button>
      </div>
    </form>
  );
}

export function QuestionsEditor({ eventId, questions }: { eventId: string; questions: QuestionRow[] }) {
  const [editing, setEditing] = useState<string | null>(null);
  const cmd = (q: QuestionRow, c: "up" | "down" | "delete") => () => questionCommandAction(eventId, q.id, c);

  return (
    <div className="space-y-3">
      {questions.length === 0 && editing !== "new" && (
        <p className="text-sm text-muted">No custom questions. Guests only give their name, email and the details you ask for above.</p>
      )}
      <ul className="space-y-3">
        {questions.map((q, i) => (
          <li key={q.id} className="rounded-lg border border-line p-4">
            {editing === q.id ? (
              <QuestionForm eventId={eventId} question={q} onDone={() => setEditing(null)} />
            ) : (
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <p className="font-semibold break-words">{q.label}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="brand">{QUESTION_TYPE_LABEL[q.type]}</Badge>
                    {q.required && <Badge tone="warn">Required</Badge>}
                    {q.answers > 0 && <span className="text-xs text-muted">{q.answers} answered</span>}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1">
                  <ActionButton variant="ghost" action={cmd(q, "up")} disabled={i === 0} aria-label={`Move "${q.label}" up`}>
                    <ArrowUp className="size-4" aria-hidden />
                  </ActionButton>
                  <ActionButton variant="ghost" action={cmd(q, "down")} disabled={i === questions.length - 1} aria-label={`Move "${q.label}" down`}>
                    <ArrowDown className="size-4" aria-hidden />
                  </ActionButton>
                  <Button variant="ghost" onClick={() => setEditing(q.id)} aria-label={`Edit "${q.label}"`}>
                    <Pencil className="size-4" aria-hidden />
                  </Button>
                  <ActionButton
                    variant="ghost"
                    action={cmd(q, "delete")}
                    confirm={
                      q.answers > 0
                        ? `Delete "${q.label}"? Existing answers stay on each guest, but this question will no longer appear in CSV exports.`
                        : `Delete "${q.label}"?`
                    }
                    aria-label={`Delete "${q.label}"`}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </ActionButton>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
      {editing === "new" ? (
        <QuestionForm eventId={eventId} question={null} onDone={() => setEditing(null)} />
      ) : (
        <Button variant="secondary" onClick={() => setEditing("new")}>
          <Plus className="size-4" aria-hidden /> Add question
        </Button>
      )}
    </div>
  );
}
