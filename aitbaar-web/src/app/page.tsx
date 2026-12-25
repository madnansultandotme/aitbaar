import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  CalendarPlus,
  Check,
  ClipboardCheck,
  FileBadge2,
  FileSpreadsheet,
  History,
  ImageIcon,
  KeyRound,
  Mail,
  QrCode,
  ScanSearch,
  ShieldCheck,
  Ban,
  Eye,
  EyeOff,
  UserCheck,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { getSiteState } from "@/components/site/site-state";

export const metadata = {
  title: "Aitbaar | Participation you can trust",
  description:
    "Aitbaar is the platform for events that need proof of attendance: take registrations or import them, record check-ins with a link or QR code, let attendees generate their own certificates, and verify any certificate publicly.",
};

const PIPELINE: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: UserPlus, title: "Registered", text: "Guests register on your event page, or you import a CSV." },
  { icon: QrCode, title: "Attended", text: "Check-in with a unique link or QR code." },
  { icon: ClipboardCheck, title: "Eligible", text: "The server confirms registration and attendance." },
  { icon: FileBadge2, title: "Certificate", text: "Attendees generate their own PDF." },
  { icon: BadgeCheck, title: "Verified", text: "Anyone can confirm it on a public page." },
];

const ORGANIZER_STEPS = [
  "Create an event, then open registration on its public page or import your guest list from a CSV.",
  "Design a certificate: upload a background and place the participant name visually.",
  "Open attendance and share the check-in link or QR code. Close it when the event ends.",
  "Review who attended, correct exceptions by hand, and revoke a certificate if you must.",
];

const PARTICIPANT_STEPS = [
  "Open the event's check-in link and enter the email you registered with.",
  "After the event, confirm your email with a one-time code.",
  "Generate and download your certificate. It carries a QR code anyone can scan to verify it.",
];

const FEATURES: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: FileSpreadsheet,
    title: "CSV import with a preview",
    text: "Missing columns, invalid and duplicate emails are flagged before anything is saved. Only validated rows are imported.",
  },
  {
    icon: QrCode,
    title: "Link and QR check-in",
    text: "Each event has its own random link. Only guests confirmed for that exact event can mark themselves present, once.",
  },
  {
    icon: ImageIcon,
    title: "Visual certificate editor",
    text: "Drag and resize the name field, choose font, size, colour and alignment. Long names shrink to fit within limits you set.",
  },
  {
    icon: FileBadge2,
    title: "Self-service certificates",
    text: "Eligible attendees generate their own certificate. Asking again returns the same one, so there are never duplicates.",
  },
  {
    icon: ScanSearch,
    title: "Public verification",
    text: "Every certificate has an ID and a verification page. Revoked certificates stay on record and show as revoked.",
  },
  {
    icon: History,
    title: "Audit trail",
    text: "Imports, attendance changes, template edits, certificate generation and revocation are logged and cannot be edited.",
  },
];

const SHOWN = ["Participant name", "Event", "Certificate type", "Issue date", "Certificate ID"];
const HIDDEN = ["Email address", "Phone number", "Registration details", "Internal IDs"];

const TRUST: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: ShieldCheck,
    title: "The server decides eligibility",
    text: "Registered, present, certificates enabled and a template set. Nothing the browser sends can change that.",
  },
  {
    icon: KeyRound,
    title: "Identity before certificates",
    text: "Attendees confirm their email with a short-lived one-time code. Email lookup alone never unlocks a certificate.",
  },
  {
    icon: Ban,
    title: "Revocation without erasure",
    text: "A revoked certificate is never deleted. Its verification page says it is no longer valid.",
  },
  {
    icon: Mail,
    title: "Limited exposure",
    text: "Attempts are rate limited, and public pages never reveal who is or is not registered.",
  },
];

function SectionHeading({ id, eyebrow, title, text }: { id: string; eyebrow: string; title: string; text?: string }) {
  return (
    <div className="max-w-2xl">
      <p className="text-sm font-semibold tracking-wide text-brand uppercase">{eyebrow}</p>
      <h2 id={id} className="mt-2 text-3xl font-semibold tracking-tight text-ink">
        {title}
      </h2>
      {text && <p className="mt-3 text-base text-muted">{text}</p>}
    </div>
  );
}

const pill =
  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors";

export default async function Home() {
  const state = await getSiteState();
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <SiteHeader landing />

      <main id="main-content">
        {/* Hero */}
        <section aria-labelledby="hero-heading" className="aitbaar-hero-wash border-b border-line">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 lg:grid-cols-[1.12fr_0.88fr] lg:py-24">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-brand-border bg-brand-soft px-3 py-1 text-xs font-semibold tracking-wide text-brand uppercase">
                <BadgeCheck className="size-3.5" aria-hidden />
                Aitbaar by Zeppelin Labs
              </p>
              <h1 id="hero-heading" className="mt-5 text-4xl font-bold tracking-tight text-ink sm:text-5xl lg:text-[3.4rem] lg:leading-[1.08]">
                Participation you can <span className="text-brand">trust.</span>
              </h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
                Aitbaar is an event platform for proof of attendance. Organizers take or import registrations, record who
                actually showed up, and attendees generate certificates that anyone can verify online.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                {state.user ? (
                  <ButtonLink href={state.dashboardHref ?? "/dashboard"} className="min-h-12 px-6 text-base">
                    Go to dashboard <ArrowRight className="size-4" aria-hidden />
                  </ButtonLink>
                ) : state.registrationOpen ? (
                  <ButtonLink href="/auth/register" className="min-h-12 px-6 text-base">
                    Create organizer account <ArrowRight className="size-4" aria-hidden />
                  </ButtonLink>
                ) : (
                  <ButtonLink href="/auth/login" className="min-h-12 px-6 text-base">
                    Organizer sign in <ArrowRight className="size-4" aria-hidden />
                  </ButtonLink>
                )}
                <ButtonLink href="/certificates" variant="secondary" className="min-h-12 px-6 text-base">
                  {state.hasParticipantSession ? "My certificates" : "Get my certificate"}
                </ButtonLink>
              </div>
              <p className="mt-5 text-sm text-muted">
                {!state.user && (
                  <>
                    Already organizing?{" "}
                    <Link href="/auth/login" className="font-semibold text-brand hover:underline">Sign in</Link>
                    {" · "}
                  </>
                )}
                Have a certificate?{" "}
                <Link href="/verify" className="font-semibold text-brand hover:underline">Verify it</Link>
              </p>
            </div>

            {/* aria-label on a plain div is ignored by screen readers; a labelled figure is announced. */}
            <figure className="aitbaar-card-shadow-lg overflow-hidden rounded-2xl border border-line bg-white" aria-labelledby="pipeline-caption">
              <div className="flex items-center justify-between border-b border-line bg-brand px-5 py-3.5 text-white">
                <figcaption id="pipeline-caption" className="text-sm font-semibold">From registration to verified proof</figcaption>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold">
                  <span className="size-1.5 rounded-full bg-emerald-300" aria-hidden /> Server verified
                </span>
              </div>
              <ol className="relative space-y-0.5 p-5 sm:p-6">
                {PIPELINE.map((step, i) => (
                  <li key={step.title} className="relative flex gap-4 py-2.5">
                    {i < PIPELINE.length - 1 && (
                      <span aria-hidden className="absolute top-12 bottom-[-0.25rem] left-[1.18rem] w-px bg-brand-border" />
                    )}
                    <span className="relative grid size-10 shrink-0 place-items-center rounded-xl border border-brand-border bg-brand-soft text-brand shadow-xs">
                      <step.icon className="size-5" aria-hidden />
                    </span>
                    <div className="pt-0.5">
                      <p className="font-semibold text-ink">{step.title}</p>
                      <p className="text-sm text-muted">{step.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </figure>
          </div>
        </section>

        {/* Core rule */}
        <section aria-labelledby="rule-heading" className="border-b border-line bg-surface">
          <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-16 md:grid-cols-[1fr_1.3fr]">
            <div>
              <p className="text-xs font-semibold tracking-[0.14em] text-brand uppercase">The rule behind it</p>
              <h2 id="rule-heading" className="mt-2 text-3xl font-bold tracking-tight text-ink">
                Registration is not attendance.
              </h2>
            </div>
            <div className="aitbaar-card-shadow space-y-4 rounded-2xl border border-line bg-white p-6 text-base leading-relaxed text-muted sm:p-7">
              <p>
                Most certificates are issued from a registration list, so they prove nothing about who actually came.
                Aitbaar separates the two. A certificate is available only to someone who is registered for the event{" "}
                <span className="font-semibold text-ink">and</span> has a recorded check-in.
              </p>
              <p>
                Organizers never bulk-generate certificates. Each attendee generates their own, after the server has
                checked their eligibility, so every certificate on record corresponds to a real person who attended.
              </p>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" aria-labelledby="how-heading" className="border-b border-line bg-white scroll-mt-16">
          <div className="mx-auto max-w-6xl px-4 py-16">
            <SectionHeading
              id="how-heading"
              eyebrow="How it works"
              title="One flow, two sides"
              text="Organizers set the event up. Attendees do the rest themselves."
            />
            <div className="mt-10 grid gap-6 md:grid-cols-2">
              <div className="aitbaar-card-shadow flex flex-col rounded-2xl border border-line bg-white p-6 sm:p-7">
                <div className="mb-5 flex items-center gap-3">
                  <span className="grid size-11 place-items-center rounded-xl bg-brand text-white shadow-xs">
                    <CalendarPlus className="size-5" aria-hidden />
                  </span>
                  <div>
                    <h3 className="text-lg font-bold text-ink">For organizers</h3>
                    <p className="text-xs text-muted">Web studio & offline Android companion</p>
                  </div>
                </div>
                <ol className="space-y-4">
                  {ORGANIZER_STEPS.map((text, i) => (
                    <li key={text} className="flex gap-3">
                      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-bold text-brand">
                        {i + 1}
                      </span>
                      <p className="text-sm leading-relaxed text-ink">{text}</p>
                    </li>
                  ))}
                </ol>
                <div className="mt-auto pt-6">
                  <ButtonLink
                    href={state.dashboardHref ?? (state.registrationOpen ? "/auth/register" : "/auth/login")}
                    variant="secondary"
                  >
                    {state.user ? "Open dashboard" : state.registrationOpen ? "Start organizing" : "Organizer sign in"}
                  </ButtonLink>
                </div>
              </div>

              <div className="aitbaar-card-shadow flex flex-col rounded-2xl border border-line bg-white p-6 sm:p-7">
                <div className="mb-5 flex items-center gap-3">
                  <span className="grid size-11 place-items-center rounded-xl bg-gold-soft text-gold ring-1 ring-gold/30">
                    <UserCheck className="size-5" aria-hidden />
                  </span>
                  <div>
                    <h3 className="text-lg font-bold text-ink">For participants</h3>
                    <p className="text-xs text-muted">No account or password needed</p>
                  </div>
                </div>
                <ol className="space-y-4">
                  {PARTICIPANT_STEPS.map((text, i) => (
                    <li key={text} className="flex gap-3">
                      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-surface text-xs font-bold text-ink">
                        {i + 1}
                      </span>
                      <p className="text-sm leading-relaxed text-ink">{text}</p>
                    </li>
                  ))}
                </ol>
                <p className="mt-5 text-sm text-muted">Your registered email is your identity.</p>
                <div className="mt-auto pt-4">
                  <ButtonLink href="/certificates" variant="secondary">
                    Get my certificate
                  </ButtonLink>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" aria-labelledby="features-heading" className="border-b border-line bg-surface scroll-mt-16">
          <div className="mx-auto max-w-6xl px-4 py-16">
            <SectionHeading
              id="features-heading"
              eyebrow="Features"
              title="Everything between the guest list and the certificate"
            />
            <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((f) => (
                <li
                  key={f.title}
                  className="aitbaar-card-shadow rounded-2xl border border-line bg-white p-6 transition-all duration-150 hover:-translate-y-0.5 hover:border-brand/35"
                >
                  <span className="grid size-11 place-items-center rounded-xl bg-brand-soft text-brand">
                    <f.icon className="size-5" aria-hidden />
                  </span>
                  <h3 className="mt-4 text-base font-bold text-ink">{f.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted">{f.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Verification */}
        <section id="verification" aria-labelledby="verify-heading" className="border-b border-line bg-white scroll-mt-16">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 lg:grid-cols-2">
            <div>
              <SectionHeading
                id="verify-heading"
                eyebrow="Verification"
                title="Anyone can check a certificate"
                text="Every certificate has an ID such as CERT-HKD-2026-000921 and a QR code that opens its public verification page. Employers, universities and organizers can confirm it in seconds, with no account."
              />
              <div className="mt-7 flex flex-wrap gap-3">
                <ButtonLink href="/verify" className="min-h-11 px-5">
                  Verify a certificate <ArrowRight className="size-4" aria-hidden />
                </ButtonLink>
              </div>
            </div>
            <div className="aitbaar-card-shadow space-y-6 rounded-2xl border border-line bg-surface/60 p-6 sm:p-7">
              <div>
                <p className="mb-3 flex items-center gap-2 text-sm font-bold text-ink">
                  <Eye className="size-4 text-ok" aria-hidden /> The page shows
                </p>
                <ul className="flex flex-wrap gap-2">
                  {SHOWN.map((item) => (
                    <li key={item} className={`${pill} border-emerald-200 bg-ok-soft text-ok`}>
                      <Check className="size-3.5" aria-hidden /> {item}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="mb-3 flex items-center gap-2 text-sm font-bold text-ink">
                  <EyeOff className="size-4 text-bad" aria-hidden /> It never shows
                </p>
                <ul className="flex flex-wrap gap-2">
                  {HIDDEN.map((item) => (
                    <li key={item} className={`${pill} border-line bg-white text-muted`}>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
              <p className="border-t border-line pt-4 text-sm text-muted">
                A revoked certificate stays on record and clearly reads “Certificate Revoked. This certificate is no
                longer valid.”
              </p>
            </div>
          </div>
        </section>

        {/* Trust */}
        <section aria-labelledby="trust-heading" className="border-b border-line bg-surface">
          <div className="mx-auto max-w-6xl px-4 py-16">
            <SectionHeading
              id="trust-heading"
              eyebrow="Built to be trusted"
              title="The checks happen on the server"
            />
            <ul className="mt-10 grid gap-4 sm:grid-cols-2">
              {TRUST.map((t) => (
                <li key={t.title} className="aitbaar-card-shadow flex gap-4 rounded-2xl border border-line bg-white p-6">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
                    <t.icon className="size-5" aria-hidden />
                  </span>
                  <div>
                    <h3 className="font-bold text-ink">{t.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted">{t.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Final call */}
        <section aria-labelledby="cta-heading" className="bg-white">
          <div className="mx-auto max-w-6xl px-4 py-16">
            <div className="aitbaar-card-shadow-lg flex flex-col items-start justify-between gap-6 rounded-2xl bg-brand p-8 text-white sm:p-10 md:flex-row md:items-center">
              <div className="max-w-xl">
                <h2 id="cta-heading" className="text-2xl font-bold tracking-tight sm:text-3xl">
                  Run your next event with proof of attendance.
                </h2>
                <p className="mt-2 text-emerald-100">
                  {state.user
                    ? "Open your dashboard to create an event, take registrations and open check-in."
                    : "Create an organizer account, take registrations and open check-in."}
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                {state.user ? (
                  <Link
                    href={state.dashboardHref ?? "/dashboard"}
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-white px-6 text-base font-semibold text-brand shadow-sm transition-colors hover:bg-emerald-50"
                  >
                    Go to dashboard <ArrowRight className="size-4" aria-hidden />
                  </Link>
                ) : (
                  <>
                    {state.registrationOpen && (
                      <Link
                        href="/auth/register"
                        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-white px-6 text-base font-semibold text-brand shadow-sm transition-colors hover:bg-emerald-50"
                      >
                        Create organizer account
                      </Link>
                    )}
                    <Link
                      href="/auth/login"
                      className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-white/35 bg-white/10 px-6 text-base font-semibold text-white transition-colors hover:bg-white/20"
                    >
                      Sign in
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter variant="full" />
    </div>
  );
}
