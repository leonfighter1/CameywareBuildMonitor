import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// The tests resolve "@/…" as the page does (tsconfig's paths); components render to markup in Node (S93).
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
});
