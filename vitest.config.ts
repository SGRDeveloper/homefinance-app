import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    include: ["tests/**/*.spec.ts"],
    setupFiles: ["tests/setup.ts"],
    reporters: ["default"],
    hookTimeout: 30000,
    testTimeout: 30000,
    restoreMocks: true
  }
});
