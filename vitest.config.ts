import { defineConfig } from "vitest/config";
import path from "path";
import { existsSync } from "fs";

export default defineConfig({
    test: {
        environment: "jsdom",
        setupFiles: ["./src/test/setup.ts"],
        globals: true,
        include: ["src/**/*.test.ts", "src/**/*.test.tsx", "scripts/check-migration-baseline.test.mjs"],
    },
    resolve: {
        alias: {
            "@cloud/research": path.resolve(__dirname, existsSync(path.resolve(__dirname, "src/cloud/research/index.ts")) ? "src/cloud/research/index.ts" : "src/cloud-stubs/research.ts"),
            "@": path.resolve(__dirname, "./src"),
            "server-only": path.resolve(__dirname, "./node_modules/next/dist/compiled/server-only/empty.js"),
        },
    },
});
