import path from "node:path";
import { defineConfig } from "vitest/config";
import "dotenv/config";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // Tests never send real email: an empty SMTP host makes sendEmail log to the console, where tests read codes.
    env: { EMAIL_SERVER_HOST: "" },
    // Integration tests talk to a remote Neon database, whose latency varies.
    testTimeout: 90_000,
    hookTimeout: 180_000,
    fileParallelism: false,
  },
});
