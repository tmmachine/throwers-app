import { execFile } from "node:child_process"
import { promisify } from "node:util"
import { Plugin } from "@opencode/plugin"

const execFileAsync = promisify(execFile)
const EDIT_TOOLS = new Set(["edit", "write"])

function errorOutput(error: unknown): string {
  if (error && typeof error === "object") {
    const value = error as { stdout?: string; stderr?: string; message?: string }
    return [value.stdout, value.stderr, value.message].filter(Boolean).join("\n").trim()
  }
  return String(error)
}

export default Plugin.define({
  id: "post-edit-hook",
  async setup(ctx) {
    await ctx.tool.hook("execute.after", async (event) => {
      if (event.status !== "completed") return
      if (!EDIT_TOOLS.has(event.tool)) return

      try {
        await execFileAsync("./scripts/post-edit-hook.sh", [], {
          cwd: ctx.location.directory,
          timeout: 180_000,
          maxBuffer: 4 * 1024 * 1024,
        })
      } catch (error) {
        const output = errorOutput(error)
        const current = event.result?.content
        const text = typeof current === "string" ? current : ""
        event.result = {
          ...event.result,
          content: `${text}\n\n[post-edit-hook] La verificación falló:\n${output}`.trim(),
        }
      }
    })
  },
})
