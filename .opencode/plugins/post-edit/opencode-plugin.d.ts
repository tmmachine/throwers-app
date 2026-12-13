// Tipos mínimos del host OpenCode para validar el plugin con `tsc`.
// En runtime, OpenCode resuelve `@opencode/plugin`; este shim solo evita
// arrastrar el SDK completo como dependencia de la aplicación.
declare module "@opencode/plugin" {
  export interface ToolExecuteAfterEvent {
    tool: string
    status: "completed" | "error"
    result?: { content?: string } & Record<string, unknown>
    error?: { message: string }
  }

  export interface PluginContext {
    location: { directory: string }
    tool: {
      hook(
        name: "execute.after",
        callback: (event: ToolExecuteAfterEvent) => void | Promise<void>,
      ): Promise<unknown>
    }
  }

  export const Plugin: {
    define(definition: {
      id: string
      setup(ctx: PluginContext): void | Promise<void>
    }): unknown
  }
}
