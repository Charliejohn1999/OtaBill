import type { Tool, ToolDefinition, ToolContext, ToolResult } from "./types.js";

export class ToolRegistry {
  private tools = new Map<string, Tool>();

  register(tool: Tool): void {
    if (this.tools.has(tool.definition.name)) {
      throw new Error(`Tool "${tool.definition.name}" already registered`);
    }
    if (tool.definition.permissions.some((permission) => permission !== "read")) {
      throw new Error(`Tool "${tool.definition.name}" requests a forbidden permission`);
    }
    this.tools.set(tool.definition.name, tool);
  }

  get(name: string): Tool | undefined {
    return this.tools.get(name);
  }

  has(name: string): boolean {
    return this.tools.has(name);
  }

  list(): ToolDefinition[] {
    return Array.from(this.tools.values()).map((t) => t.definition);
  }

  listByCategory(category: string): ToolDefinition[] {
    return this.list().filter((d) => d.category === category);
  }

  async execute(
    name: string,
    input: Record<string, unknown>,
    context: ToolContext,
  ): Promise<ToolResult> {
    const tool = this.tools.get(name);
    if (!tool) {
      return {
        success: false,
        data: null,
        requiresConfirmation: false,
        error: `Tool "${name}" not found`,
      };
    }

    const parsed = tool.inputSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        data: null,
        requiresConfirmation: false,
        error: "Invalid tool input",
      };
    }

    try {
      return await tool.handler(parsed.data, context);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Unknown error";
      return {
        success: false,
        data: null,
        requiresConfirmation: false,
        error: message,
      };
    }
  }
}
