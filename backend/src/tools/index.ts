import { ToolRegistry } from "./registry.js";
import { draftDevis } from "./definitions/draftDevis.js";

export const registry = new ToolRegistry();

registry.register(draftDevis);

export type { Tool, ToolDefinition, ToolResult, ToolContext, ToolHandler, ToolParam, ToolPermission } from "./types.js";
