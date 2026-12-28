import { Brand } from "./ui";

export function PageLoader() {
  return (
    <div className="flex min-h-[16rem] items-center justify-center" role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-3 text-center">
        <Brand />
        <p className="text-sm text-muted">Loading page…</p>
      </div>
    </div>
  );
}
