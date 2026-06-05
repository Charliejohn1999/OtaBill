export type ToolPermission = "read" | "write" | "delete" | "send";

export type ToolCategory =
  | "quotes"
  | "invoices"
  | "clients"
  | "documents"
  | "communication"
  | "analytics";

export interface ToolParam {
  name: string;
  type: "string" | "number" | "boolean" | "object" | "array";
  description: string;
  required: boolean;
  default?: unknown;
  enum?: string[];
}

export interface ToolExample {
  title: string;
  input: Record<string, unknown>;
  output: Record<string, unknown>;
}

export interface ToolOutputSchema {
  type: string;
  description: string;
  properties?: Record<string, { type: string; description: string }>;
}

export interface ToolDefinition {
  name: string;
  description: string;
  category: ToolCategory;
  permissions: ToolPermission[];
  params: ToolParam[];
  output: ToolOutputSchema;
  examples: ToolExample[];
}

export interface ToolContext {
  userId: string;
  prisma: any;
}

export interface PendingAction {
  tool: string;
  payload: Record<string, unknown>;
}

export interface ToolResult<T = unknown> {
  success: boolean;
  data: T | null;
  requiresConfirmation: boolean;
  confirmationMessage?: string;
  pendingAction?: PendingAction;
  requiresAI?: boolean;
  error?: string;
}

export type ToolHandler = (
  input: Record<string, unknown>,
  context: ToolContext,
) => Promise<ToolResult>;

export interface Tool {
  definition: ToolDefinition;
  handler: ToolHandler;
}
