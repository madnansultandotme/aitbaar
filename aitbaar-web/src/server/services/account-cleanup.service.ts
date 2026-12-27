import { db } from "@/lib/db/client";
import { getStorage } from "@/lib/storage";
import { AVATAR_KEY_PREFIX, AVATAR_FILE_PATTERN } from "@/lib/avatar";
import { writeAudit } from "./audit.service";

/**
 * Anonymize deleted accounts that are past their 90-day restore window.
 * Called by the daily cleanup cron job. Removes name, email, and avatar,
 * replacing them with anonymized placeholders. Events and certificates remain.
 */
export async function anonymizeExpiredAccounts(now: Date): Promise<number> {
  // Find accounts deleted more than 90 days ago that haven't been anonymized yet
  const ninetyDaysAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
  
  const accounts = await db.user.findMany({
    where: {
      deletedAt: { lt: ninetyDaysAgo },
      anonymizedAt: null,
    },
    select: { id: true, email: true, image: true },
  });

  if (accounts.length === 0) return 0;

  const storage = getStorage();
  
  for (const account of accounts) {
    try {
      // Delete avatar from storage if exists
      if (account.image) {
        const key = account.image.replace("/api/storage/", "");
        if (key.startsWith(AVATAR_KEY_PREFIX) && AVATAR_FILE_PATTERN.test(key.slice(AVATAR_KEY_PREFIX.length))) {
          await storage.delete(key).catch((err) => {
            console.error(`[anonymize] Could not delete avatar for user ${account.id}:`, err);
          });
        }
      }

      // Anonymize the account: clear name, email, image, and mark as anonymized
      await db.user.update({
        where: { id: account.id },
        data: {
          name: "Deleted account",
          email: `deleted-${account.id}@anonymized.local`,
          image: null,
          anonymizedAt: now,
        },
      });

      // Record the anonymization in audit log
      await writeAudit({
        userId: account.id,
        action: "ACCOUNT_ANONYMIZED",
        entityType: "User",
        entityId: account.id,
        metadata: { 
          originalEmail: account.email,
          anonymizedAt: now.toISOString(),
        },
      }).catch((err) => {
        console.error(`[anonymize] Could not write audit log for user ${account.id}:`, err);
      });
    } catch (error) {
      console.error(`[anonymize] Failed to anonymize user ${account.id}:`, error);
      // Continue with other accounts even if one fails
    }
  }

  return accounts.length;
}
