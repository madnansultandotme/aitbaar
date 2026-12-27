"use client";

import { useState } from "react";
import { Button, Field, Notice, Select } from "@/components/ui";
import type { ColumnMapping } from "@/lib/validation/csv";

interface ColumnMappingProps {
  headers: string[];
  onConfirm: (mapping: ColumnMapping) => void;
  onCancel: () => void;
}

export function ColumnMappingForm({ headers, onConfirm, onCancel }: ColumnMappingProps) {
  // Auto-detect common column names
  const detectColumn = (field: string): string => {
    const normalized = headers.map(h => h.toLowerCase().trim());
    
    if (field === "name") {
      const nameIndex = normalized.findIndex(h => 
        h === "name" || h === "full name" || h === "fullname" || h === "participant name" || h === "guest name"
      );
      return nameIndex >= 0 ? headers[nameIndex] : "";
    }
    
    if (field === "email") {
      const emailIndex = normalized.findIndex(h => 
        h === "email" || h === "email address" || h === "e-mail" || h === "mail"
      );
      return emailIndex >= 0 ? headers[emailIndex] : "";
    }
    
    if (field === "phone") {
      const phoneIndex = normalized.findIndex(h => 
        h === "phone" || h === "phone number" || h === "mobile" || h === "contact" || h === "telephone"
      );
      return phoneIndex >= 0 ? headers[phoneIndex] : "";
    }
    
    if (field === "organization") {
      const orgIndex = normalized.findIndex(h => 
        h === "organization" || h === "organisation" || h === "company" || h === "org"
      );
      return orgIndex >= 0 ? headers[orgIndex] : "";
    }
    
    if (field === "role") {
      const roleIndex = normalized.findIndex(h => 
        h === "role" || h === "title" || h === "job title" || h === "position"
      );
      return roleIndex >= 0 ? headers[roleIndex] : "";
    }
    
    if (field === "registration_id") {
      const regIdIndex = normalized.findIndex(h => 
        h === "registration id" || h === "registration_id" || h === "registrationid" || h === "reg id" || h === "id"
      );
      return regIdIndex >= 0 ? headers[regIdIndex] : "";
    }
    
    return "";
  };

  const [mapping, setMapping] = useState<ColumnMapping>({
    name: detectColumn("name"),
    email: detectColumn("email"),
    phone: detectColumn("phone"),
    organization: detectColumn("organization"),
    role: detectColumn("role"),
    registration_id: detectColumn("registration_id"),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mapping.name || !mapping.email) {
      return; // Form validation will show errors
    }
    onConfirm(mapping);
  };

  const isValid = mapping.name && mapping.email;

  return (
    <div className="rounded-lg border border-line bg-white p-5">
      <h3 className="text-base font-semibold text-ink">Map Your CSV Columns</h3>
      <p className="mt-1 text-sm text-muted">
        Match your CSV column headers to the required fields. We've auto-detected some common names.
      </p>

      <div className="mt-4">
        <Notice tone="neutral">
          Your CSV has {headers.length} column{headers.length === 1 ? "" : "s"}: <strong>{headers.join(", ")}</strong>
        </Notice>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          {/* Required Fields */}
          <Field
            label="Name *"
            htmlFor="name-mapping"
            hint="The participant's full name"
            error={!mapping.name ? "Required" : undefined}
          >
            <Select
              id="name-mapping"
              value={mapping.name}
              onChange={(e) => setMapping({ ...mapping, name: e.target.value })}
              required
              aria-invalid={!mapping.name}
            >
              <option value="">Select a column...</option>
              {headers.map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </Select>
          </Field>

          <Field
            label="Email *"
            htmlFor="email-mapping"
            hint="The participant's email address"
            error={!mapping.email ? "Required" : undefined}
          >
            <Select
              id="email-mapping"
              value={mapping.email}
              onChange={(e) => setMapping({ ...mapping, email: e.target.value })}
              required
              aria-invalid={!mapping.email}
            >
              <option value="">Select a column...</option>
              {headers.map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </Select>
          </Field>

          {/* Optional Fields */}
          <Field label="Phone" htmlFor="phone-mapping" hint="Optional">
            <Select
              id="phone-mapping"
              value={mapping.phone || ""}
              onChange={(e) => setMapping({ ...mapping, phone: e.target.value || undefined })}
            >
              <option value="">Skip this field</option>
              {headers.map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Organization" htmlFor="org-mapping" hint="Optional">
            <Select
              id="org-mapping"
              value={mapping.organization || ""}
              onChange={(e) => setMapping({ ...mapping, organization: e.target.value || undefined })}
            >
              <option value="">Skip this field</option>
              {headers.map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Role" htmlFor="role-mapping" hint="Optional">
            <Select
              id="role-mapping"
              value={mapping.role || ""}
              onChange={(e) => setMapping({ ...mapping, role: e.target.value || undefined })}
            >
              <option value="">Skip this field</option>
              {headers.map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Registration ID" htmlFor="regid-mapping" hint="Optional">
            <Select
              id="regid-mapping"
              value={mapping.registration_id || ""}
              onChange={(e) => setMapping({ ...mapping, registration_id: e.target.value || undefined })}
            >
              <option value="">Skip this field</option>
              {headers.map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="flex gap-2">
          <Button type="submit" disabled={!isValid}>
            Continue to preview
          </Button>
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </form>
    </div>
  );
}
