import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { include: ["tests/**/*.test.ts"], env: { AUTH_SECRET: "unit-test-secret-unit-test-secret-123", TRUST_PROXY_HEADERS: "true" } },
});
