"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useActionState } from "react";
import { Badge, Button, Field, Input, Pagination, TableWrap, formatDate, td, th } from "@/components/ui";
import { FormMessage } from "@/components/client";
import { bulkDeleteOrganizersAction, bulkSuspendOrganizersAction } from "./actions";

type OrganizerRow = {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  createdAt: Date;
  suspendedAt: Date | null;
  deletedAt: Date | null;
  _count: { events: number; templates: number };
  certificates: number;
};

type Props = {
  items: OrganizerRow[];
  page: number;
  pageSize: number;
  total: number;
  query?: string;
};

export function OrganizerBulkTable({ items, page, pageSize, total, query }: Props) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [suspendState, suspendAction, suspending] = useActionState(bulkSuspendOrganizersAction, null);
  const [deleteState, deleteAction, deleting] = useActionState(bulkDeleteOrganizersAction, null);
  const selected = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selectable = items.filter((item) => !item.deletedAt);
  const allSelected = selectable.length > 0 && selectable.every((item) => selected.has(item.id));
  const selectedItems = items.filter((item) => selected.has(item.id));
  const canSuspend = selectedItems.length > 0 && selectedItems.every((item) => !item.suspendedAt && !item.deletedAt);

  function toggleOne(id: string) {
    setSelectedIds((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  }

  function togglePage() {
    setSelectedIds((current) => allSelected
      ? current.filter((id) => !selectable.some((item) => item.id === id))
      : [...new Set([...current, ...selectable.map((item) => item.id)])]);
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm font-medium text-ink">
          <input type="checkbox" checked={allSelected} onChange={togglePage} aria-label="Select all eligible organizers on this page" />
          Select page
        </label>
        <span className="text-sm text-muted" aria-live="polite">{selectedIds.length} selected</span>
        {selectedItems.some((item) => item.suspendedAt) && (
          <span className="text-sm text-muted">Suspended accounts can be deleted, but must be deselected before bulk suspension.</span>
        )}
      </div>

      <TableWrap>
        <thead>
          <tr>
            <th className={th}><span className="sr-only">Select</span></th>
            <th className={th}>Organizer</th>
            <th className={th}>Joined</th>
            <th className={th}>Events</th>
            <th className={th}>Templates</th>
            <th className={th}>Certificates</th>
            <th className={th}>Status</th>
          </tr>
        </thead>
        <tbody>
          {items.map((organizer) => (
            <tr key={organizer.id}>
              <td className={td}>
                <input
                  type="checkbox"
                  checked={selected.has(organizer.id)}
                  disabled={Boolean(organizer.deletedAt)}
                  onChange={() => toggleOne(organizer.id)}
                  aria-label={`Select ${organizer.name}`}
                />
              </td>
              <td className={td}>
                <Link href={`/admin/organizers/${organizer.id}`} className="font-medium text-brand underline">{organizer.name}</Link>
                <div className="text-xs text-muted">{organizer.email}</div>
              </td>
              <td className={td}>{formatDate(organizer.createdAt)}</td>
              <td className={`${td} tabular-nums`}>{organizer._count.events}</td>
              <td className={`${td} tabular-nums`}>{organizer._count.templates}</td>
              <td className={`${td} tabular-nums`}>{organizer.certificates}</td>
              <td className={td}>
                <div className="flex flex-wrap gap-1.5">
                  <Badge tone={organizer.deletedAt ? "warn" : organizer.suspendedAt ? "bad" : "ok"}>
                    {organizer.deletedAt ? "Deletion scheduled" : organizer.suspendedAt ? "Suspended" : "Active"}
                  </Badge>
                  {organizer.deletedAt && organizer.suspendedAt && <Badge tone="bad">Suspended</Badge>}
                  {!organizer.emailVerified && <Badge>Unverified</Badge>}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </TableWrap>

      <details className="mt-5 rounded-xl border border-line bg-white p-4">
        <summary className="min-h-11 cursor-pointer content-center font-semibold text-ink">
          Bulk actions <span className="ml-1 text-sm font-normal text-muted">({selectedIds.length} selected)</span>
        </summary>
        <div className="mt-4 grid gap-6 lg:grid-cols-2">
          <form action={suspendAction} className="space-y-3">
            {selectedIds.map((id) => <input key={id} type="hidden" name="userId" value={id} />)}
            <FormMessage state={suspendState} />
            <div>
              <h2 className="font-semibold text-ink">Suspend selected</h2>
              <p className="mt-1 text-sm text-muted">Signs the selected organizers out and disables their public pages. No records are deleted.</p>
            </div>
            <Field label="Reason (optional, added to each audit entry)" htmlFor="bulkSuspendReason">
              <Input id="bulkSuspendReason" name="reason" maxLength={500} disabled={selectedIds.length === 0} />
            </Field>
            <Button type="submit" variant="secondary" disabled={!canSuspend || suspending}>
              {suspending ? "Suspending…" : "Suspend selected organizers"}
            </Button>
          </form>

          <form action={deleteAction} className="space-y-3 border-t border-line pt-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
            {selectedIds.map((id) => <input key={id} type="hidden" name="userId" value={id} />)}
            <FormMessage state={deleteState} />
            <div>
              <h2 className="font-semibold text-ink">Schedule deletion</h2>
              <p className="mt-1 text-sm text-muted">Accounts are restorable for 90 days; events and certificates remain. After the restore window, personal details are anonymized.</p>
            </div>
            <Field label={`Type DELETE ${selectedIds.length} to confirm`} htmlFor="bulkDeleteConfirmation">
              <Input
                id="bulkDeleteConfirmation"
                name="confirmation"
                required
                autoComplete="off"
                disabled={selectedIds.length === 0}
                className="max-w-sm font-mono"
              />
            </Field>
            <Field label="Reason (optional, added to each audit entry)" htmlFor="bulkDeleteReason">
              <Input id="bulkDeleteReason" name="reason" maxLength={500} disabled={selectedIds.length === 0} />
            </Field>
            <Button type="submit" variant="danger" disabled={selectedIds.length === 0 || deleting}>
              {deleting ? "Scheduling deletion…" : "Schedule deletion for selected"}
            </Button>
          </form>
        </div>
      </details>

      <Pagination
        page={page}
        pageSize={pageSize}
        total={total}
        hrefFor={(nextPage) => `?page=${nextPage}${query ? `&q=${encodeURIComponent(query)}` : ""}`}
      />
    </>
  );
}
