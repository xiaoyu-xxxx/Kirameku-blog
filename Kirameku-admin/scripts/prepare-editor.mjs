import { cpSync, mkdirSync } from "node:fs"
import { createRequire } from "node:module"
import { dirname, join } from "node:path"

const require = createRequire(import.meta.url)
const source = dirname(require.resolve("vditor/dist/index.css"))
const target = new URL("../public/vendor/vditor/dist/", import.meta.url)
mkdirSync(target, { recursive: true })
for (const entry of ["css", "images", "js", "index.css", "method.min.js"]) {
  cpSync(join(source, entry), new URL(entry, target), { recursive: true })
}
