"use client";

import Link from "next/link";
import { useActionState, useId, useRef, useState } from "react";
import { Clock, ExternalLink, FileText, ListOrdered, Mail, X } from "lucide-react";
import { Button, Field, Input, NewTabHint, Notice, Select, Textarea } from "@/components/ui";
import { SuccessState } from "@/components/visual";
import { FormMessage, submitKeepingValues } from "@/components/client";
import { LocalDateTime } from "@/components/local-time";
import { FIELD_LABEL, FIXED_FIELDS } from "@/lib/registration/settings";
import { SOCIAL_LABEL, type Question, type QuestionConfig } from "@/lib/registration/questions";
import type { PublicRegistration, PublicTicket, RequestResult, SubmitResult } from "@/server/services/registration.service";
import { registerAction } from "./public-actions";

const AVAILABILITY_TEXT: Record<PublicTicket["availability"], string> = {
  ON_SALE: "Available",
  SOLD_OUT: "Sold out",
  NOT_YET: "Not on sale yet",
  ENDED: "Sales ended",
};

function TermsQuestion({ q }: { q: Question }) {
  const cfg = q.config as QuestionConfig<"TERMS">;
  const [opened, setOpened] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const termsRef = useRef<HTMLDialogElement>(null);
  const id = useId();
  const mustOpen = cfg.content === "TEXT" && cfg.showBeforeAccept && !opened;
  return (
    <fieldset className="space-y-2 rounded-md border border-line p-3">
      <legend className="px-1 text-sm font-medium">
        {q.label}
        {q.required && <span className="text-bad"> *</span>}
      </legend>
      {q.helpText && <p className="text-xs text-muted">{q.helpText}</p>}
      {cfg.content === "TEXT" ? (
        <>
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              setOpened(true);
              termsRef.current?.showModal();
            }}
          >
            <FileText className="size-4" aria-hidden /> Read the terms
          </Button>
          <dialog ref={termsRef} aria-labelledby={`${id}-t`} className="aitbaar-card-shadow-lg aitbaar-reveal-up m-auto w-[min(40rem,92vw)] rounded-2xl border border-line bg-white p-0 backdrop:bg-slate-950/50 backdrop:backdrop-blur-[2px]">
            <div className="flex items-center justify-between border-b border-line bg-surface/60 px-5 py-3.5">
              <h3 id={`${id}-t`} className="font-semibold text-ink">{q.label}</h3>
              <Button type="button" variant="ghost" aria-label="Close terms" onClick={() => termsRef.current?.close()}>
                <X className="size-4" aria-hidden />
              </Button>
            </div>
            <div className="max-h-[60vh] overflow-y-auto px-5 py-4 text-sm whitespace-pre-line">{cfg.text}</div>
            <div className="border-t border-line px-5 py-3 text-right">
              <Button
                type="button"
                onClick={() => {
                  setAccepted(true);
                  termsRef.current?.close();
                }}
              >
                Accept terms
              </Button>
            </div>
          </dialog>
        </>
      ) : (
        <a href={cfg.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-sm font-medium text-brand underline">
          Read the terms <ExternalLink className="size-3.5" aria-hidden />
          <NewTabHint />
        </a>
      )}
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          name={`q:${q.id}`}
          required={q.required}
          checked={accepted}
          disabled={mustOpen}
          onChange={(e) => setAccepted(e.target.checked)}
          className="mt-0.5 size-4 accent-brand"
        />
        <span>
          I agree to the terms{mustOpen && <span className="block text-xs text-muted">Open the terms first.</span>}
        </span>
      </label>
      {cfg.requireSignature && accepted && (
        <Field label="Type your full name to sign" htmlFor={`${id}-sig`}>
          <Input id={`${id}-sig`} name={`q:${q.id}:signature`} maxLength={200} required autoComplete="name" />
        </Field>
      )}
    </fieldset>
  );
}

function QuestionInput({ q }: { q: Question }) {
  const id = `q-${q.id}`;
  const name = `q:${q.id}`;
  const label = q.required ? `${q.label} *` : q.label;
  const hint = q.helpText ?? undefined;
  switch (q.type) {
    case "SHORT_TEXT":
      return (
        <Field label={label} htmlFor={id} hint={hint}>
          <Input id={id} name={name} maxLength={500} required={q.required} />
        </Field>
      );
    case "LONG_TEXT":
      return (
        <Field label={label} htmlFor={id} hint={hint}>
          <Textarea id={id} name={name} rows={4} maxLength={2000} required={q.required} />
        </Field>
      );
    case "SINGLE_CHOICE": {
      const { options } = q.config as QuestionConfig<"SINGLE_CHOICE">;
      return (
        <Field label={label} htmlFor={id} hint={hint}>
          <Select id={id} name={name} required={q.required} defaultValue="">
            <option value="">Choose…</option>
            {options.map((o) => (
              <option key={o} value={o}>{o}</option>
            ))}
          </Select>
        </Field>
      );
    }
    case "MULTI_CHOICE": {
      const { options } = q.config as QuestionConfig<"MULTI_CHOICE">;
      return (
        <fieldset className="space-y-1.5">
          <legend className="text-sm font-medium">{label}</legend>
          {hint && <p className="text-xs text-muted">{hint}</p>}
          {options.map((o) => (
            <label key={o} className="flex items-center gap-2 text-sm">
              <input type="checkbox" name={name} value={o} className="size-4 accent-brand" /> {o}
            </label>
          ))}
        </fieldset>
      );
    }
    case "CHECKBOX":
      return (
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name={name} required={q.required} className="mt-0.5 size-4 accent-brand" />
          <span>
            <span className="font-medium">{label}</span>
            {hint && <span className="block text-xs text-muted">{hint}</span>}
          </span>
        </label>
      );
    case "TERMS":
      return <TermsQuestion q={q} />;
    case "WEBSITE":
      return (
        <Field label={label} htmlFor={id} hint={hint}>
          <Input id={id} name={name} inputMode="url" autoCapitalize="none" placeholder="example.com" required={q.required} />
        </Field>
      );
    case "SOCIAL": {
      const { platform } = q.config as QuestionConfig<"SOCIAL">;
      return (
        <Field label={label} htmlFor={id} hint={hint ?? `${SOCIAL_LABEL[platform]} username or profile link`}>
          <Input id={id} name={name} autoCapitalize="none" placeholder="@username" required={q.required} />
        </Field>
      );
    }
    case "NUMBER": {
      const cfg = q.config as QuestionConfig<"NUMBER">;
      return (
        <Field label={label} htmlFor={id} hint={hint}>
          <Input
            id={id}
            name={name}
            type="number"
            inputMode={cfg.integer ? "numeric" : "decimal"}
            step={cfg.integer ? 1 : "any"}
            min={cfg.min ?? undefined}
            max={cfg.max ?? undefined}
            required={q.required}
            className="max-w-48"
          />
        </Field>
      );
    }
    case "DATE":
      return (
        <Field label={label} htmlFor={id} hint={hint}>
          <Input id={id} name={name} type="date" required={q.required} className="max-w-56" />
        </Field>
      );
  }
}

export function Result({ result }: { result: SubmitResult | RequestResult }) {
  if (result.status === "CONFIRMATION_SENT") {
    return (
      <div className="aitbaar-reveal-up space-y-4 py-4 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl border border-brand-border bg-brand-soft text-brand" aria-hidden>
          <Mail className="size-7" />
        </span>
        <div className="space-y-1.5">
          <p className="text-xl font-bold tracking-tight text-ink">Check your email</p>
          <p className="mx-auto max-w-sm text-sm leading-6 text-muted">
            We sent a confirmation link to the address you entered. Open it within 24 hours to complete your registration. If it does not arrive, check your spam folder.
          </p>
        </div>
      </div>
    );
  }
  if (result.status === "IGNORED") return <Notice tone="ok">Thank you. Your registration was received.</Notice>;
  if (result.status === "GOING") {
    return (
      <SuccessState
        title="Registration confirmed"
        description={`You're registered. Check in at the event with this email address.`}
        meta={`Registration ID: ${result.registrationId}${result.ticketName ? ` · ${result.ticketName}` : ""}`}
        action={
          <Link
            href="/certificates"
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            Go to My certificates
          </Link>
        }
      />
    );
  }
  const view = {
    PENDING: {
      icon: Clock,
      box: "border-amber-200 bg-warn-soft text-warn",
      title: "Pending approval",
      text: "The organizer will review your registration. You can check its status any time in My certificates.",
    },
    WAITLIST: {
      icon: ListOrdered,
      box: "border-brand-border bg-brand-soft text-brand",
      title: "You're on the waitlist",
      text: "This event is currently full. The organizer may approve you if a place opens up.",
    },
  }[result.status];
  const Icon = view.icon;
  return (
    <div className="aitbaar-reveal-up space-y-4 py-4 text-center">
      <span className={`mx-auto grid size-14 place-items-center rounded-2xl border ${view.box}`} aria-hidden>
        <Icon className="size-7" />
      </span>
      <div className="space-y-1.5">
        <p className="text-xl font-bold tracking-tight text-ink">{view.title}</p>
        <p className="mx-auto max-w-sm text-sm leading-6 text-muted">{view.text}</p>
      </div>
      <p className="text-sm text-muted">
        Registration ID{" "}
        <span className="rounded bg-surface px-1.5 py-0.5 font-mono font-semibold text-ink ring-1 ring-line">
          {result.registrationId}
        </span>
        {result.ticketName && <> · {result.ticketName}</>}
      </p>
      <Link
        href="/certificates"
        className="inline-flex min-h-11 items-center justify-center rounded-lg border border-line bg-white px-5 text-sm font-semibold text-ink transition-colors hover:border-brand/40 hover:bg-surface"
      >
        Go to My certificates
      </Link>
    </div>
  );
}

export function RegisterDialog({ eventSlug, eventName, registration }: { eventSlug: string; eventName: string; registration: PublicRegistration }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const [state, action, pending] = useActionState(registerAction.bind(null, eventSlug), null);
  const waitlist = registration.state === "WAITLIST";
  const selectable = registration.tickets.filter((t) => t.availability === "ON_SALE" || (waitlist && t.availability === "SOLD_OUT"));
  const result = state?.ok ? (state.data as SubmitResult | RequestResult) : null;

  return (
    <>
      <Button ref={triggerRef} className="min-h-11 w-full sm:w-auto" onClick={() => dialogRef.current?.showModal()}>
        {waitlist ? "Join waitlist" : "Register"}
      </Button>
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        onClose={() => triggerRef.current?.focus()}
        className="aitbaar-card-shadow-lg aitbaar-reveal-up m-auto w-[min(36rem,94vw)] rounded-2xl border border-line bg-white p-0 backdrop:bg-slate-950/50 backdrop:backdrop-blur-[2px]"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-surface/80 px-5 py-3.5 backdrop-blur-xs">
          <h2 id={titleId} className="font-bold text-ink">{waitlist ? `Join the waitlist for ${eventName}` : `Register for ${eventName}`}</h2>
          <Button type="button" variant="ghost" aria-label="Close" onClick={() => dialogRef.current?.close()}>
            <X className="size-4" aria-hidden />
          </Button>
        </div>
        <div className="max-h-[80vh] overflow-y-auto px-5 py-5">
          {result ? (
            <Result result={result} />
          ) : (
            <form onSubmit={submitKeepingValues(action)} className="space-y-4">
              {/* FormMessage scrolls the error into view; the submit button is far down this scrolling dialog. */}
              <FormMessage state={state?.ok ? null : state} />
              {waitlist && <Notice tone="warn">This event is full. You will join the waitlist and the organizer may approve you later.</Notice>}
              <p className="text-xs text-muted">Fields marked * are required.</p>

              {registration.showTicketNames ? (
                <fieldset className="space-y-2">
                  <legend className="text-sm font-medium">Ticket *</legend>
                  {registration.tickets.map((t) => {
                    const can = selectable.includes(t);
                    return (
                      <label
                        key={t.id}
                        className={`flex items-start gap-3 rounded-xl border border-line p-3.5 text-sm transition-colors ${can ? "cursor-pointer hover:border-brand/40 has-[:checked]:border-brand has-[:checked]:bg-brand-soft/60" : "opacity-60"}`}
                      >
                        <input type="radio" name="ticketTypeId" value={t.id} disabled={!can} required defaultChecked={selectable.length === 1 && can} className="mt-0.5 size-4 accent-brand" />
                        <span className="min-w-0">
                          <span className="font-semibold">{t.name}</span>
                          {t.requireApproval && <span className="ml-2 text-xs text-muted">Requires approval</span>}
                          {t.description && <span className="block text-muted">{t.description}</span>}
                          <span className="block text-xs text-muted">
                            {AVAILABILITY_TEXT[t.availability]}
                            {t.availability === "ON_SALE" && t.salesEndAt && <> · until <LocalDateTime value={t.salesEndAt} /></>}
                            {t.availability === "NOT_YET" && t.salesStartAt && <> · from <LocalDateTime value={t.salesStartAt} /></>}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </fieldset>
              ) : (
                selectable[0] && <input type="hidden" name="ticketTypeId" value={selectable[0].id} />
              )}

              <Field label="Name *" htmlFor="reg-name">
                <Input id="reg-name" name="name" autoComplete="name" maxLength={200} required />
              </Field>
              <Field label="Email *" htmlFor="reg-email" hint="Use this email to check in and to get your certificate.">
                <Input id="reg-email" name="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" required />
              </Field>
              {FIXED_FIELDS.filter((f) => registration.fields[f] !== "HIDDEN").map((f) => {
                const required = registration.fields[f] === "REQUIRED";
                return (
                  <Field key={f} label={`${FIELD_LABEL[f]}${required ? " *" : ""}`} htmlFor={`reg-${f}`}>
                    <Input
                      id={`reg-${f}`}
                      name={f}
                      required={required}
                      maxLength={f === "phone" ? 50 : f === "organization" ? 200 : 100}
                      {...(f === "phone" ? { type: "tel", inputMode: "tel" as const, autoComplete: "tel" } : f === "organization" ? { autoComplete: "organization" } : {})}
                    />
                  </Field>
                );
              })}

              {registration.questions.map((q) => (
                <QuestionInput key={q.id} q={q} />
              ))}

              {/* Off-screen field that people never see or reach. Bots that fill every input fill this too. */}
              <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
                <label>
                  Company website
                  <input type="text" name="company_website" tabIndex={-1} autoComplete="off" defaultValue="" />
                </label>
              </div>

              <Button type="submit" className="min-h-11 w-full" disabled={pending}>
                {pending ? "Submitting…" : waitlist ? "Join waitlist" : "Register"}
              </Button>
            </form>
          )}
        </div>
      </dialog>
    </>
  );
}
