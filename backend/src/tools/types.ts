import type { PrismaClient } from "@prisma/client";
import type { ZodType } from "zod";

export type ToolPermission = "read";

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
  prisma: PrismaClient;
}

export interface ToolResult<T = unknown> {
  success: boolean;
  data: T | null;
  requiresConfirmation: boolean;
  confirmationMessage?: string;
  requiresAI?: boolean;
  error?: string;
}

export type ToolHandler = (
  input: Record<string, unknown>,
  context: ToolContext,
) => Promise<ToolResult>;

export interface Tool {
  definition: ToolDefinition;
  inputSchema: ZodType<Record<string, unknown>>;
  handler: ToolHandler;
}
