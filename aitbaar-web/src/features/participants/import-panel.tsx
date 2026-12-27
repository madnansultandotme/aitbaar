"use client";

import { useActionState, useState, useEffect } from "react";
import { Badge, Button, Input, Notice, StatCard, TableWrap, td, th } from "@/components/ui";
import { FormMessage } from "@/components/client";
import { commitImportAction, parseCsvHeadersAction, previewImportAction, type HeadersData, type PreviewData } from "@/features/events/actions";
import { ColumnMappingForm } from "./column-mapping";
import type { ColumnMapping } from "@/lib/validation/csv";

interface Summary {
  total: number;
  valid: number;
  invalid: number;
  duplicates: number;
  imported: number;
}

type ImportStep = "upload" | "mapping" | "preview" | "complete";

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
  const [step, setStep] = useState<ImportStep>("upload");
  const [headers, parseHeadersAction, parsingHeaders] = useActionState(parseCsvHeadersAction.bind(null, eventId), null);
  const [preview, previewAction, previewing] = useActionState(previewImportAction.bind(null, eventId), null);
  const [commit, commitAction, committing] = useActionState(commitImportAction.bind(null, eventId), null);
  const [mapping, setMapping] = useState<ColumnMapping | null>(null);

  const headersData = headers?.ok ? (headers.data as HeadersData) : null;
  const previewData = preview?.ok ? (preview.data as PreviewData) : null;
  const result = commit?.ok ? (commit.data as Summary) : null;

  const handleFileUpload = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    parseHeadersAction(formData);
  };

  // Automatically move to mapping step when headers are parsed
  useEffect(() => {
    if (headersData && step === "upload") {
      setStep("mapping");
    }
  }, [headersData, step]);

  const handleMappingConfirm = (columnMapping: ColumnMapping) => {
    setMapping(columnMapping);
    
    // Trigger preview with mapping
    const formData = new FormData();
    formData.append("csv", headersData!.csv);
    formData.append("mapping", JSON.stringify(columnMapping));
    previewAction(formData);
    setStep("preview");
  };

  const handleMappingCancel = () => {
    setStep("upload");
    setMapping(null);
  };

  return (
    <div className="mb-8 rounded-lg border border-line p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold">Import participants from CSV</h2>
          <p className="mt-1 text-sm text-muted">
            Upload your CSV file and map the columns to import participants.
          </p>
        </div>
        <Button variant="ghost" onClick={onClose}>Close</Button>
      </div>

      {/* Complete Step */}
      {result ? (
        <div className="mt-5 space-y-4">
          <Notice tone="ok">Import complete.</Notice>
          <SummaryGrid s={result} />
          <Button variant="secondary" onClick={onAgain}>Import another file</Button>
        </div>
      ) : (
        <>
          {/* Upload Step */}
          {step === "upload" && (
            <>
              <form onSubmit={handleFileUpload} className="mt-5 flex flex-wrap items-end gap-3">
                <div className="min-w-64 flex-1">
                  <label htmlFor="file" className="mb-1.5 block text-sm font-medium">CSV file</label>
                  <Input id="file" name="file" type="file" accept=".csv,text/csv" required className="py-1.5" />
                </div>
                <Button type="submit" variant="secondary" disabled={parsingHeaders}>
                  {parsingHeaders ? "Reading…" : "Next"}
                </Button>
              </form>
              <div className="mt-4">
                <FormMessage state={headers && !headers.ok ? headers : null} />
              </div>
              
              <div className="mt-5 rounded-lg bg-surface p-4">
                <p className="text-sm text-muted">
                  <strong>Tip:</strong> Your CSV can have any column names. After upload, you'll map your columns to our required fields:
                </p>
                <ul className="mt-2 ml-4 list-disc text-sm text-muted">
                  <li><strong>Name</strong> and <strong>Email</strong> (required)</li>
                  <li>Phone, Organization, Role, Registration ID (optional)</li>
                </ul>
              </div>
            </>
          )}

          {/* Mapping Step */}
          {step === "mapping" && headersData && (
            <div className="mt-5">
              <ColumnMappingForm
                headers={headersData.headers}
                onConfirm={handleMappingConfirm}
                onCancel={handleMappingCancel}
              />
            </div>
          )}

          {/* Preview Step */}
          {step === "preview" && (
            <>
              <div className="mt-4">
                <FormMessage state={preview && !preview.ok ? preview : null} />
                <FormMessage state={commit && !commit.ok ? commit : null} />
              </div>

              {previewing && (
                <div className="mt-5">
                  <Notice tone="neutral">Validating with your column mapping...</Notice>
                </div>
              )}

              {previewData && (
                <div className="mt-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-semibold">Preview</h3>
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setStep("mapping");
                        setMapping(null);
                      }}
                    >
                      Change mapping
                    </Button>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <StatCard label="Total" value={previewData.summary.total} />
                    <StatCard label="Valid" value={previewData.summary.valid} />
                    <StatCard label="Invalid" value={previewData.summary.invalid} />
                    <StatCard label="Duplicates" value={previewData.summary.duplicates} />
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
                      {previewData.rows.map((r) => (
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
                  {previewData.summary.total > previewData.rows.length && (
                    <p className="text-xs text-muted">Showing the first {previewData.rows.length} rows. All rows are validated on import.</p>
                  )}
                  <form action={commitAction}>
                    <input type="hidden" name="csv" value={previewData.csv} />
                    <input type="hidden" name="mapping" value={mapping ? JSON.stringify(mapping) : ""} />
                    <Button type="submit" disabled={committing || previewData.summary.valid === 0}>
                      {committing ? "Importing…" : `Import ${previewData.summary.valid} valid ${previewData.summary.valid === 1 ? "participant" : "participants"}`}
                    </Button>
                    <p className="mt-2 text-xs text-muted">Invalid and duplicate rows are skipped.</p>
                  </form>
                </div>
              )}
            </>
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
