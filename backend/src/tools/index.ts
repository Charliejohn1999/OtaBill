import { ToolRegistry } from "./registry.js";
import { createQuote } from "./definitions/createQuote.js";
import { draftDevis } from "./definitions/draftDevis.js";
import { improveQuote } from "./definitions/improveQuote.js";
import { estimatePrice } from "./definitions/estimatePrice.js";
import { createInvoiceFromQuote } from "./definitions/createInvoiceFromQuote.js";
import { createClient } from "./definitions/createClient.js";
import { findClient } from "./definitions/findClient.js";
import { searchDocuments } from "./definitions/searchDocuments.js";
import { generateEmail } from "./definitions/generateEmail.js";
import { analyzeDashboard } from "./definitions/analyzeDashboard.js";
import { generatePdf } from "./definitions/generatePdf.js";

export const registry = new ToolRegistry();

registry.register(createQuote);
registry.register(draftDevis);
registry.register(improveQuote);
registry.register(estimatePrice);
registry.register(createInvoiceFromQuote);
registry.register(createClient);
registry.register(findClient);
registry.register(searchDocuments);
registry.register(generateEmail);
registry.register(analyzeDashboard);
registry.register(generatePdf);

export type { Tool, ToolDefinition, ToolResult, ToolContext, ToolHandler, ToolParam, ToolPermission } from "./types.js";
