"use client";

import { useActionState, useState } from "react";
import { Badge, Button, Input, Notice, StatCard, TableWrap, td, th } from "@/components/ui";
import { FormMessage } from "@/components/client";
import { commitImportAction, previewImportAction, type PreviewData } from "@/features/events/actions";

interface Summary {
  total: number;
  valid: number;
  invalid: number;
  duplicates: number;
  imported: number;
}

export function ImportPanel({ eventId }: { eventId: string }) {
  const [open, setOpen] = useState(false);
  // A new key remounts the form, so reopening or importing another file starts from an empty preview
  // instead of showing the last import's result again.
  const [round, setRound] = useState(0);

  if (!open) {
    return (
      <div className="mb-6">
        <Button onClick={() => setOpen(true)}>Import participants</Button>
      </div>
    );
  }

  return (
    <ImportForm
      key={round}
      eventId={eventId}
      onClose={() => {
        setOpen(false);
        setRound((n) => n + 1);
      }}
      onAgain={() => setRound((n) => n + 1)}
    />
  );
}

function ImportForm({ eventId, onClose, onAgain }: { eventId: string; onClose: () => void; onAgain: () => void }) {
  const [preview, previewAction, previewing] = useActionState(previewImportAction.bind(null, eventId), null);
  const [commit, commitAction, committing] = useActionState(commitImportAction.bind(null, eventId), null);

  const data = preview?.ok ? (preview.data as PreviewData) : null;
  const result = commit?.ok ? (commit.data as Summary) : null;

  return (
    <div className="mb-8 rounded-lg border border-line p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold">Import participants from CSV</h2>
          <p className="mt-1 text-sm text-muted">
            Required columns: <code>name</code>, <code>email</code>. Optional: <code>registration_id</code>,{" "}
            <code>phone</code>, <code>organization</code>, <code>role</code>.
          </p>
        </div>
        <Button variant="ghost" onClick={onClose}>Close</Button>
      </div>

      {result ? (
        <div className="mt-5 space-y-4">
          <Notice tone="ok">Import complete.</Notice>
          <SummaryGrid s={result} />
          <Button variant="secondary" onClick={onAgain}>Import another file</Button>
        </div>
      ) : (
        <>
          <form action={previewAction} className="mt-5 flex flex-wrap items-end gap-3">
            <div className="min-w-64 flex-1">
              <label htmlFor="file" className="mb-1.5 block text-sm font-medium">CSV file</label>
              <Input id="file" name="file" type="file" accept=".csv,text/csv" required className="py-1.5" />
            </div>
            <Button type="submit" variant="secondary" disabled={previewing}>
              {previewing ? "Checking…" : "Preview"}
            </Button>
          </form>
          <div className="mt-4">
            <FormMessage state={preview} />
            <FormMessage state={commit && !commit.ok ? commit : null} />
          </div>

          {data && (
            <div className="mt-5 space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatCard label="Total" value={data.summary.total} />
                <StatCard label="Valid" value={data.summary.valid} />
                <StatCard label="Invalid" value={data.summary.invalid} />
                <StatCard label="Duplicates" value={data.summary.duplicates} />
              </div>
              <TableWrap>
                <thead>
                  <tr>
                    <th className={th}>Line</th>
                    <th className={th}>Name</th>
                    <th className={th}>Email</th>
                    <th className={th}>Result</th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((r) => (
                    <tr key={r.line}>
                      <td className={`${td} tabular-nums`}>{r.line}</td>
                      <td className={td}>{r.name ?? "—"}</td>
                      <td className={td}>{r.email ?? "—"}</td>
                      <td className={td}>
                        {r.status === "valid" ? (
                          <Badge tone="ok">Valid</Badge>
                        ) : (
                          <span className="inline-flex flex-wrap items-center gap-2">
                            <Badge tone={r.status === "invalid" ? "bad" : "warn"}>
                              {r.status === "invalid" ? "Invalid" : "Duplicate"}
                            </Badge>
                            <span className="text-xs text-muted">{r.errors.join(", ")}</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
              {data.summary.total > data.rows.length && (
                <p className="text-xs text-muted">Showing the first {data.rows.length} rows. All rows are validated on import.</p>
              )}
              <form action={commitAction}>
                <input type="hidden" name="csv" value={data.csv} />
                <Button type="submit" disabled={committing || data.summary.valid === 0}>
                  {committing ? "Importing…" : `Import ${data.summary.valid} valid ${data.summary.valid === 1 ? "participant" : "participants"}`}
                </Button>
                <p className="mt-2 text-xs text-muted">Invalid and duplicate rows are skipped.</p>
              </form>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function SummaryGrid({ s }: { s: Summary }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
      <StatCard label="Total" value={s.total} />
      <StatCard label="Valid" value={s.valid} />
      <StatCard label="Invalid" value={s.invalid} />
      <StatCard label="Duplicates" value={s.duplicates} />
      <StatCard label="Imported" value={s.imported} />
    </div>
  );
}
