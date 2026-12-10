// The standalone server only serves static assets that sit next to it.
// See node_modules/next/dist/docs/app/api-reference/config/next-config-js/output.md
import { cpSync, existsSync } from "node:fs";

cpSync(".next/static", ".next/standalone/.next/static", { recursive: true });
if (existsSync("public")) {
  cpSync("public", ".next/standalone/public", { recursive: true });
}
