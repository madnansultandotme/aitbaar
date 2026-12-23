/** Schedules work to run after the response is sent (Next.js `after`). */
export type Defer = (task: () => Promise<void>) => void;

/**
 * Runs `task` through `defer` when one is given, otherwise inline. Deferred failures are logged, never
 * surfaced: the caller has already answered and must not answer differently because of them.
 */
export async function runTask(defer: Defer | undefined, task: () => Promise<void>): Promise<void> {
  if (!defer) return task();
  defer(async () => {
    try {
      await task();
    } catch (error) {
      console.error("[deferred-task]", error);
    }
  });
}
