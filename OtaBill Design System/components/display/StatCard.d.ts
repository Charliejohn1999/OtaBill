import * as React from "react";

/**
 * StatCard — KPI tile for the dashboard (revenue, quotes, invoices, payments).
 * Value uses tabular mono numerals; delta auto-colors from its sign.
 *
 * @startingPoint section="Surfaces" subtitle="KPI metric tile with trend delta and icon" viewport="300x150"
 */
export interface StatCardProps extends React.HTMLAttributes<HTMLDivElement> {
  label: React.ReactNode;
  value: React.ReactNode;
  /** Delta string e.g. "+12.4%" or "-3%". */
  delta?: React.ReactNode;
  /** Force trend direction; otherwise inferred from delta sign. */
  trend?: "up" | "down" | "flat";
  /** Icon node (17px) shown top-right. */
  icon?: React.ReactNode;
  /** Secondary caption next to the delta. */
  sub?: React.ReactNode;
}
export function StatCard(props: StatCardProps): JSX.Element;
