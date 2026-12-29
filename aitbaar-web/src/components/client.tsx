"use client";

import { useRouter } from "next/navigation";
import { Check, Copy } from "lucide-react";
import { startTransition, useEffect, useRef, useState, useTransition, type ComponentProps, type FormEvent } from "react";
import { Button, Notice } from "@/components/ui";
import type { FormState } from "@/features/form-state";

/** Runs a server action on click, shows its error, refreshes server data on success. */
export function ActionButton({
  action,
  children,
  confirm,
  onDone,
  ...props
}: Omit<ComponentProps<typeof Button>, "onClick" | "action"> & {
  action: () => Promise<FormState>;
  confirm?: string;
  onDone?: (state: FormState) => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col gap-1">
      <Button
        {...props}
        disabled={pending || props.disabled}
        onClick={() => {
          if (confirm && !window.confirm(confirm)) return;
          setError(null);
          start(async () => {
            try {
              const result = await action();
              if (!result.ok) setError(result.error ?? "Something went wrong. Please try again.");
              else {
                router.refresh();
                onDone?.(result);
              }
            } catch (error) {
              console.error("Server action request failed", error);
              setError("This page may be out of date. Reload it and try again.");
            }
          });
        }}
      >
        {pending ? "Working…" : children}
      </Button>
      {error && (
        <span role="alert" className="max-w-xs text-xs text-bad">
          {error}
        </span>
      )}
    </span>
  );
}

export function CopyButton({ value, label = "Copy" }: { value: string; label?: string }) {
  const [result, setResult] = useState<"copied" | "failed" | null>(null);
  return (
    <Button
      type="button"
      variant="secondary"
      onClick={async () => {
        // The clipboard API is missing on plain-http origins and can be blocked by the browser.
        let outcome: "copied" | "failed" = "copied";
        try {
          await navigator.clipboard.writeText(value);
        } catch {
          outcome = "failed";
        }
        setResult(outcome);
        setTimeout(() => setResult(null), outcome === "failed" ? 3000 : 1800);
      }}
    >
      {result === "copied" ? (
        <Check className="size-4 text-ok" aria-hidden />
      ) : (
        <Copy className="size-4 text-muted" aria-hidden />
      )}
      <span aria-live="polite">{result === "copied" ? "Copied" : result === "failed" ? "Copy failed" : label}</span>
    </Button>
  );
}

/**
 * `onSubmit` handler that runs a `useActionState` action without React's automatic form reset, so a
 * validation error does not wipe what the person typed.
 */
export function submitKeepingValues(action: (fd: FormData) => void) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => action(fd));
  };
}

export function FormMessage({ state }: { state: FormState | null }) {
  const ref = useRef<HTMLDivElement>(null);
  // Messages sit at the top of the form. On long forms the submit button is far below, so bring the
  // message into view; "nearest" leaves the page still when it is already visible.
  useEffect(() => {
    if (state?.error || state?.message) ref.current?.scrollIntoView({ block: "nearest" });
  }, [state]);
  if (!state || (!state.error && !state.message)) return null;
  return (
    <div ref={ref} className="scroll-mt-4">
      {state.error ? <Notice tone="bad">{state.error}</Notice> : <Notice tone="ok">{state.message}</Notice>}
    </div>
  );
}
