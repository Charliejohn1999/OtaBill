import type { Tool, ToolDefinition, ToolContext, ToolResult } from "./types.js";

export class ToolRegistry {
  private tools = new Map<string, Tool>();

  register(tool: Tool): void {
    if (this.tools.has(tool.definition.name)) {
      throw new Error(`Tool "${tool.definition.name}" already registered`);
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

    const missing = tool.definition.params
      .filter((p) => p.required && !(p.name in input))
      .map((p) => p.name);

    if (missing.length > 0) {
      return {
        success: false,
        data: null,
        requiresConfirmation: false,
        error: `Missing required parameters: ${missing.join(", ")}`,
      };
    }

    try {
      return await tool.handler(input, context);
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
