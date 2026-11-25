"use client";

import { useMemo, useState } from "react";
import type { QAReport, Severity } from "@/lib/types";

const SEVERITY_STYLES: Record<Severity, string> = {
  error: "bg-[#fdecea] text-[#b42318]",
  warning: "bg-[#fff3e6] text-[#b4690e]",
  info: "bg-[#eef4f6] text-[#3b4f52]",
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
    <div className="space-y-10">
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="max-w-3xl space-y-2">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--ink-primary)]">
            Data quality inspector
          </h1>
          <p className="text-[15px] text-[var(--ink-secondary)]">
            Automated schema, chronology, outlier, and cross-file audit across all 54 downloaded
            Zenodo files. Every row number refers directly to the 1-based line number in the
            source CSV.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 shrink-0">
          <a
            href="/data/qa_findings.csv"
            download="qa_findings.csv"
            className="px-3.5 py-2 text-xs font-mono font-medium bg-[var(--ink-primary)] text-white hover:bg-[#233838]"
          >
            Download qa_findings.csv
          </a>
          <a
            href="/data/qa_report.json"
            download="qa_report.json"
            className="px-3.5 py-2 text-xs font-mono font-medium border border-[var(--border-strong)] bg-white text-[var(--ink-primary)] hover:bg-[var(--bg-inset)]"
          >
            Download qa_report.json
          </a>
        </div>
      </section>

      {/* Summary Counts */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border border-[var(--border-hairline)] bg-white divide-y lg:divide-y-0 lg:divide-x divide-[var(--border-hairline)]">
        <div className="p-4">
          <div className="text-xs text-[var(--ink-muted)]">Hard parse errors</div>
          <div className="mt-1 text-2xl font-mono font-semibold tabular-nums text-[var(--accent-pine)]">
            {report.summary.by_severity.error}
          </div>
          <div className="mt-0.5 text-xs font-mono text-[var(--ink-muted)]">
            Zero broken dates or types
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-[var(--ink-muted)]">Warnings flagged</div>
          <div className="mt-1 text-2xl font-mono font-semibold tabular-nums text-[var(--accent-amber)]">
            {report.summary.by_severity.warning}
          </div>
          <div className="mt-0.5 text-xs font-mono text-[var(--ink-muted)]">
            Field notes, outliers, discrepancies
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-[var(--ink-muted)]">Informational notes</div>
          <div className="mt-1 text-2xl font-mono font-semibold tabular-nums">
            {report.summary.by_severity.info}
          </div>
          <div className="mt-0.5 text-xs font-mono text-[var(--ink-muted)]">
            Schema &amp; metadata observations
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-[var(--ink-muted)]">Explicit transformations</div>
          <div className="mt-1 text-2xl font-mono font-semibold tabular-nums">
            {report.summary.total_transformations}
          </div>
          <div className="mt-0.5 text-xs font-mono text-[var(--ink-muted)]">
            Zero silent edits
          </div>
        </div>
      </section>

      {/* Paper Count Reconciliation */}
      <section className="surface-panel p-5 space-y-3">
        <h2 className="text-lg font-semibold text-[var(--ink-primary)]">
          Paper count reconciliation
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse hairline-table text-sm">
            <thead>
              <tr className="text-xs text-[var(--ink-muted)] bg-[var(--bg-canvas)]">
                <th className="py-2.5 px-3 font-medium">Metric</th>
                <th className="py-2.5 px-3 font-medium text-right">Raw CSV</th>
                <th className="py-2.5 px-3 font-medium text-right">Reconciled</th>
                <th className="py-2.5 px-3 font-medium text-right">Paper</th>
                <th className="py-2.5 px-3 font-medium">Status</th>
                <th className="py-2.5 px-3 font-medium">Explanation</th>
              </tr>
            </thead>
            <tbody className="text-[13px]">
              {report.count_reconciliation.map((row) => (
                <tr key={row.metric}>
                  <td className="py-3 px-3 font-medium text-[var(--ink-primary)]">{row.metric}</td>
                  <td className="py-3 px-3 font-mono tabular-nums text-right">{row.dataset_raw}</td>
                  <td className="py-3 px-3 font-mono tabular-nums text-right font-semibold">
                    {row.dataset_reconciled}
                  </td>
                  <td className="py-3 px-3 font-mono tabular-nums text-right">
                    {row.paper_reported}
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={`inline-block px-2 py-0.5 text-xs font-medium ${
                        row.matches_paper
                          ? "bg-[#e6f4ee] text-[var(--accent-pine)]"
                          : "bg-[#fdecea] text-[#b42318]"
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

      {/* Filterable Findings Table */}
      <section className="surface-panel p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[var(--ink-primary)]">
              Traceable findings ({filtered.length} of {report.findings.length})
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Filter by severity, source file, or rule keyword.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Filter by severity"
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-mono border border-[var(--border-strong)] bg-white"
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
              className="px-2.5 py-1.5 text-xs font-mono border border-[var(--border-strong)] bg-white"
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
              placeholder="Search rule, value, message..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="px-3 py-1.5 text-xs border border-[var(--border-strong)] bg-white min-w-[210px]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse hairline-table text-xs">
            <thead>
              <tr className="text-[var(--ink-muted)] bg-[var(--bg-canvas)]">
                <th className="py-2 px-3 font-medium">Severity</th>
                <th className="py-2 px-3 font-medium">File</th>
                <th className="py-2 px-3 font-medium text-right">Line</th>
                <th className="py-2 px-3 font-medium">Column</th>
                <th className="py-2 px-3 font-medium">Rule</th>
                <th className="py-2 px-3 font-medium">Observed value &amp; detail</th>
              </tr>
            </thead>
            <tbody className="align-top">
              {filtered.map((f, idx) => (
                <tr key={`${f.file}-${f.rule}-${f.row ?? "na"}-${idx}`} className="hover:bg-[var(--bg-canvas)]">
                  <td className="py-2.5 px-3">
                    <span
                      className={`inline-block px-2 py-0.5 font-mono text-[11px] font-medium ${SEVERITY_STYLES[f.severity]}`}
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
                  <td className="py-2.5 px-3 font-mono text-[var(--ink-primary)]">{f.rule}</td>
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
                    No findings match the current filter. Clear the search box or switch severity
                    to inspect all {report.findings.length} entries.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Explicit Transformation Log */}
      <section className="surface-panel p-5 space-y-3">
        <h2 className="text-lg font-semibold text-[var(--ink-primary)]">
          Logged pipeline transformations ({report.transformations.length})
        </h2>
        <p className="text-xs text-[var(--ink-muted)]">
          Every normalization executed by <code>pipeline/src/load.py</code> is recorded here so raw
          inputs and cleaned outputs remain auditable.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse hairline-table text-xs">
            <thead>
              <tr className="text-[var(--ink-muted)] bg-[var(--bg-canvas)]">
                <th className="py-2 px-3 font-medium">Dataset</th>
                <th className="py-2 px-3 font-medium">Rule</th>
                <th className="py-2 px-3 font-medium text-right">Count</th>
                <th className="py-2 px-3 font-medium">Description</th>
              </tr>
            </thead>
            <tbody>
              {report.transformations.map((t, idx) => (
                <tr key={`${t.dataset}-${t.rule}-${idx}`}>
                  <td className="py-2.5 px-3 font-mono text-[var(--ink-primary)]">{t.dataset}</td>
                  <td className="py-2.5 px-3 font-mono text-[var(--ink-secondary)]">{t.rule}</td>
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
