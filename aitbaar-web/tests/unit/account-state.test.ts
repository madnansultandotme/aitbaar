import { describe, expect, it } from "vitest";
import { activeOwnerWhere, isOwnerInactive } from "@/lib/auth/account-state";

describe("public owner eligibility", () => {
  it("treats only active, non-anonymized owners as eligible", () => {
    expect(isOwnerInactive({ suspendedAt: null, deletedAt: null, anonymizedAt: null })).toBe(false);
    expect(isOwnerInactive({ suspendedAt: new Date(), deletedAt: null, anonymizedAt: null })).toBe(true);
    expect(isOwnerInactive({ suspendedAt: null, deletedAt: new Date(), anonymizedAt: null })).toBe(true);
    expect(isOwnerInactive({ suspendedAt: null, deletedAt: null, anonymizedAt: new Date() })).toBe(true);
    expect(activeOwnerWhere).toEqual({ suspendedAt: null, deletedAt: null, anonymizedAt: null });
  });
});
