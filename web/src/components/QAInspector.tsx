"use client";

import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import type { QAReport, Severity } from "@/lib/types";

const SEVERITY_STYLES: Record<Severity, string> = {
  error: "bg-[var(--accent-signal-soft)] text-[var(--accent-signal)]",
  warning: "bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]",
  info: "bg-[var(--bg-elevated)] text-[var(--ink-secondary)]",
};

export default function QAInspector({ report }: { report: QAReport }) {
  const [severityFilter, setSeverityFilter] = useState<string>("all");
  const [fileFilter, setFileFilter] = useState<string>("all");
  const [query, setQuery] = useState<string>("");

  const files = useMemo(
    () => Array.from(new Set(report.findings.map((f) => f.file))).sort(),
    [report.findings]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return report.findings.filter((f) => {
      if (severityFilter !== "all" && f.severity !== severityFilter) return false;
      if (fileFilter !== "all" && f.file !== fileFilter) return false;
      if (!q) return true;
      return (
        f.file.toLowerCase().includes(q) ||
        f.rule.toLowerCase().includes(q) ||
        f.message.toLowerCase().includes(q) ||
        (f.value ?? "").toLowerCase().includes(q) ||
        (f.column ?? "").toLowerCase().includes(q)
      );
    });
  }, [report.findings, severityFilter, fileFilter, query]);

  return (
    <div className="space-y-8">
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="max-w-3xl space-y-2.5">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-[var(--ink-primary)]">
            Data quality audit
          </h1>
          <p className="text-sm sm:text-base text-[var(--ink-secondary)]">
            Schema, chronology, outlier, and cross-file checks across all 54 Zenodo files. Each row
            index points to the 1-based line number in the original CSV.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2.5 w-full md:w-auto shrink-0">
          <a href="/data/qa_findings.csv" download="qa_findings.csv" className="btn-pill-blue w-full sm:w-auto">
            <Download className="w-4 h-4" strokeWidth={1.75} />
            <span>Download CSV</span>
          </a>
          <a href="/data/qa_report.json" download="qa_report.json" className="btn-pill-soft w-full sm:w-auto">
            <Download className="w-4 h-4" strokeWidth={1.75} />
            <span>Download JSON</span>
          </a>
        </div>
      </section>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="hud-panel p-4 sm:p-5">
          <div className="text-xs text-[var(--ink-muted)] font-medium">Hard parse errors</div>
          <div className="mt-2 font-display text-3xl font-bold tabular-nums text-[var(--accent-emerald)]">
            {report.summary.by_severity.error}
          </div>
          <div className="mt-1 text-xs text-[var(--ink-muted)]">No broken dates or types</div>
        </div>
        <div className="hud-panel p-4 sm:p-5">
          <div className="text-xs text-[var(--ink-muted)] font-medium">Warnings flagged</div>
          <div className="mt-2 font-display text-3xl font-bold tabular-nums text-[var(--accent-amber)]">
            {report.summary.by_severity.warning}
          </div>
          <div className="mt-1 text-xs text-[var(--ink-muted)]">
            Field notes, outliers, swaps
          </div>
        </div>
        <div className="hud-panel p-4 sm:p-5">
          <div className="text-xs text-[var(--ink-muted)] font-medium">Informational notes</div>
          <div className="mt-2 font-display text-3xl font-bold tabular-nums text-[var(--ink-primary)]">
            {report.summary.by_severity.info}
          </div>
          <div className="mt-1 text-xs text-[var(--ink-muted)]">Metadata &amp; schema checks</div>
        </div>
        <div className="showcase-dark p-4 sm:p-5">
          <div className="text-xs text-white/70 font-medium">Logged transformations</div>
          <div className="mt-2 font-display text-3xl font-bold tabular-nums text-white">
            {report.summary.total_transformations}
          </div>
          <div className="mt-1 text-xs text-white/75">Every cleanup recorded</div>
        </div>
      </section>

      <section className="hud-panel p-4 sm:p-6 space-y-4">
        <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
          Paper count reconciliation
        </h2>
        <div className="overflow-x-auto custom-scroll">
          <table className="w-full text-left border-collapse hairline-table text-sm">
            <thead>
              <tr className="text-xs text-[var(--ink-muted)] bg-[var(--bg-elevated)]">
                <th className="py-3 px-3 font-medium">Metric</th>
                <th className="py-3 px-3 font-medium text-right">Raw CSV</th>
                <th className="py-3 px-3 font-medium text-right">Reconciled</th>
                <th className="py-3 px-3 font-medium text-right">Paper</th>
                <th className="py-3 px-3 font-medium">Status</th>
                <th className="py-3 px-3 font-medium">Explanation</th>
              </tr>
            </thead>
            <tbody className="text-[13px]">
              {report.count_reconciliation.map((row) => (
                <tr key={row.metric}>
                  <td className="py-3 px-3 font-semibold text-[var(--ink-primary)]">{row.metric}</td>
                  <td className="py-3 px-3 font-mono tabular-nums text-right">{row.dataset_raw}</td>
                  <td className="py-3 px-3 font-mono tabular-nums text-right font-semibold">
                    {row.dataset_reconciled}
                  </td>
                  <td className="py-3 px-3 font-mono tabular-nums text-right">
                    {row.paper_reported}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center whitespace-nowrap px-2.5 py-1 rounded-full text-xs font-medium ${
                        row.matches_paper
                          ? "bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]"
                          : "bg-[var(--accent-signal-soft)] text-[var(--accent-signal)]"
                      }`}
                    >
                      {row.matches_paper ? "Exact match" : "Mismatch"}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-xs text-[var(--ink-secondary)]">{row.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="hud-panel p-4 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[var(--ink-primary)] tabular-nums">
              Traceable findings ({filtered.length} of {report.findings.length})
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Filter by severity, source file, or keyword.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2 w-full md:w-auto">
            <select
              aria-label="Filter by severity"
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="w-full sm:w-auto min-h-[42px] px-3.5 rounded-full text-xs font-medium border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)]"
            >
              <option value="all">All severities ({report.findings.length})</option>
              <option value="error">Errors ({report.summary.by_severity.error})</option>
              <option value="warning">Warnings ({report.summary.by_severity.warning})</option>
              <option value="info">Info ({report.summary.by_severity.info})</option>
            </select>

            <select
              aria-label="Filter by file"
              value={fileFilter}
              onChange={(e) => setFileFilter(e.target.value)}
              className="w-full sm:w-auto max-w-full min-h-[42px] px-3.5 rounded-full text-xs font-medium border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)]"
            >
              <option value="all">All files ({files.length})</option>
              {files.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>

            <input
              type="search"
              enterKeyHint="search"
              aria-label="Search audit findings"
              placeholder="Search rule, value, message..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full sm:w-[220px] min-h-[42px] px-4 rounded-full text-xs border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)]"
            />
          </div>
        </div>

        <div className="overflow-x-auto custom-scroll">
          <table className="w-full text-left border-collapse hairline-table text-xs">
            <thead>
              <tr className="text-[var(--ink-muted)] bg-[var(--bg-elevated)]">
                <th className="py-2.5 px-3 font-medium">Severity</th>
                <th className="py-2.5 px-3 font-medium">File</th>
                <th className="py-2.5 px-3 font-medium text-right whitespace-nowrap">CSV line</th>
                <th className="py-2.5 px-3 font-medium">Column</th>
                <th className="py-2.5 px-3 font-medium">Rule</th>
                <th className="py-2.5 px-3 font-medium">Observed value &amp; detail</th>
              </tr>
            </thead>
            <tbody className="align-top">
              {filtered.map((f, idx) => (
                <tr
                  key={`${f.file}-${f.rule}-${f.row ?? "na"}-${idx}`}
                  className="hover:bg-[var(--bg-elevated)]"
                >
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center whitespace-nowrap px-2.5 py-0.5 rounded-full font-mono text-[11px] font-medium ${SEVERITY_STYLES[f.severity]}`}
                    >
                      {f.severity}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[var(--ink-primary)] whitespace-nowrap">
                    {f.file}
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums text-right text-[var(--ink-muted)]">
                    {f.row ?? "—"}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[var(--ink-secondary)]">
                    {f.column ?? "—"}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[var(--accent-blue)]">{f.rule}</td>
                  <td className="py-2.5 px-3 space-y-0.5">
                    {f.value && (
                      <div className="font-mono text-[11px] text-[var(--ink-primary)]">
                        {f.value}
                      </div>
                    )}
                    <div className="text-[var(--ink-secondary)]">{f.message}</div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 px-3 text-center text-[var(--ink-muted)]">
                    No findings match the current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="hud-panel p-6 space-y-3">
        <h2 className="font-display text-base font-bold text-[var(--ink-primary)] tabular-nums">
          Logged pipeline transformations ({report.transformations.length})
        </h2>
        <div className="overflow-x-auto custom-scroll">
          <table className="w-full text-left border-collapse hairline-table text-xs">
            <thead>
              <tr className="text-[var(--ink-muted)] bg-[var(--bg-elevated)]">
                <th className="py-2.5 px-3 font-medium">Dataset</th>
                <th className="py-2.5 px-3 font-medium">Rule</th>
                <th className="py-2.5 px-3 font-medium text-right">Count</th>
                <th className="py-2.5 px-3 font-medium">Description</th>
              </tr>
            </thead>
            <tbody>
              {report.transformations.map((t, idx) => (
                <tr key={`${t.dataset}-${t.rule}-${idx}`}>
                  <td className="py-2.5 px-3 font-mono text-[var(--ink-primary)]">{t.dataset}</td>
                  <td className="py-2.5 px-3 font-mono text-[var(--accent-blue)]">{t.rule}</td>
                  <td className="py-2.5 px-3 font-mono tabular-nums text-right font-semibold">
                    {t.count}
                  </td>
                  <td className="py-2.5 px-3 text-[var(--ink-secondary)]">{t.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
