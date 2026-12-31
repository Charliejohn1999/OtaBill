import type { FastifyReply, FastifyRequest } from "fastify";

type Metric = { count: number; durationSeconds: number };

const pdfAttempts = new Map<string, Metric>();

export function recordPdfAttempt(target: "primary" | "retry" | "backup", outcome: "success" | "timeout" | "error", elapsedMs: number) {
  const labels = `target="${target}",outcome="${outcome}"`;
  const metric = pdfAttempts.get(labels) ?? { count: 0, durationSeconds: 0 };
  metric.count++;
  metric.durationSeconds += elapsedMs / 1000;
  pdfAttempts.set(labels, metric);
}

// Refus d'un plafond d'usage par compte (services/usage.ts), par type.
const quotaDenied = new Map<string, number>();

export function recordQuotaDenied(kind: string) {
  quotaDenied.set(kind, (quotaDenied.get(kind) ?? 0) + 1);
}

function escapeLabel(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n");
}

export class RuntimeMetrics {
  private readonly started = new WeakMap<object, bigint>();
  private readonly requests = new Map<string, Metric>();
  private active = 0;

  onRequest(request: FastifyRequest) {
    this.active += 1;
    this.started.set(request, process.hrtime.bigint());
  }

  onResponse(request: FastifyRequest, reply: FastifyReply) {
    this.active = Math.max(0, this.active - 1);
    const started = this.started.get(request);
    this.started.delete(request);
    const durationSeconds = started ? Number(process.hrtime.bigint() - started) / 1_000_000_000 : 0;
    const method = request.method.toUpperCase();
    const route = request.routeOptions?.url || "unmatched";
    const statusClass = `${Math.floor(reply.statusCode / 100)}xx`;
    const key = JSON.stringify([method, route, statusClass]);
    const metric = this.requests.get(key) || { count: 0, durationSeconds: 0 };
    metric.count += 1;
    metric.durationSeconds += durationSeconds;
    this.requests.set(key, metric);
  }

  render() {
    const lines = [
      "# HELP otabill_http_active_requests In-flight Fastify requests.",
      "# TYPE otabill_http_active_requests gauge",
      `otabill_http_active_requests ${this.active}`,
      "# HELP otabill_http_requests_total Completed requests grouped by route template.",
      "# TYPE otabill_http_requests_total counter",
      "# HELP otabill_http_request_duration_seconds Request duration grouped by route template.",
      "# TYPE otabill_http_request_duration_seconds summary",
    ];
    for (const [key, metric] of this.requests) {
      const [method, route, statusClass] = JSON.parse(key) as [string, string, string];
      const labels = `method="${escapeLabel(method)}",route="${escapeLabel(route)}",status_class="${escapeLabel(statusClass)}"`;
      lines.push(`otabill_http_requests_total{${labels}} ${metric.count}`);
      lines.push(`otabill_http_request_duration_seconds_count{${labels}} ${metric.count}`);
      lines.push(`otabill_http_request_duration_seconds_sum{${labels}} ${metric.durationSeconds.toFixed(6)}`);
    }
    lines.push("# TYPE otabill_pdf_render_duration_seconds summary");
    for (const [labels, metric] of pdfAttempts) {
      lines.push(`otabill_pdf_render_duration_seconds_count{${labels}} ${metric.count}`);
      lines.push(`otabill_pdf_render_duration_seconds_sum{${labels}} ${metric.durationSeconds.toFixed(6)}`);
    }
    lines.push("# HELP otabill_usage_quota_denied_total Requests refused by a per-account usage quota.");
    lines.push("# TYPE otabill_usage_quota_denied_total counter");
    for (const [kind, total] of quotaDenied) {
      lines.push(`otabill_usage_quota_denied_total{kind="${escapeLabel(kind)}"} ${total}`);
    }
    lines.push("");
    return lines.join("\n");
  }
}
