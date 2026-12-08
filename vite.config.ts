import { defineConfig } from "vite-plus"
import preact from "@preact/preset-vite"

// https://vite.dev/config/
export default defineConfig({
  base: "./",
  plugins: [preact()],
  fmt: { semi: false, proseWrap: "never" },
  lint: { options: { typeAware: true, typeCheck: true } },
  test: { include: ["src/**/*.test.ts", "tests/**/*.test.ts"], testTimeout: 60_000 },
})
