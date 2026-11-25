"use client";

import { useMemo, useState } from "react";
import { Download, ShieldCheck } from "lucide-react";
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
    <div className="space-y-6">
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="max-w-3xl space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink-primary)] flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-[var(--accent-emerald)]" />
            Data quality inspector
          </h1>
          <p className="text-sm text-[var(--ink-secondary)]">
            Automated schema, chronology, outlier, and cross-file audit across all 54 downloaded
            Zenodo files. Every line index refers directly to the 1-based row number in the source
            CSV.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 shrink-0">
          <a
            href="/data/qa_findings.csv"
            download="qa_findings.csv"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-mono font-semibold bg-[var(--accent-ice)] text-[#091016] hover:opacity-90"
          >
            <Download className="w-3.5 h-3.5" />
            qa_findings.csv
          </a>
          <a
            href="/data/qa_report.json"
            download="qa_report.json"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-mono font-medium border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <Download className="w-3.5 h-3.5" />
            qa_report.json
          </a>
        </div>
      </section>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="hud-panel p-4">
          <div className="text-xs text-[var(--ink-muted)]">Hard parse errors</div>
          <div className="mt-1 text-2xl font-mono font-semibold tabular-nums text-[var(--accent-emerald)]">
            {report.summary.by_severity.error}
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-[var(--ink-muted)]">
            Zero broken dates or types
          </div>
        </div>
        <div className="hud-panel p-4">
          <div className="text-xs text-[var(--ink-muted)]">Warnings flagged</div>
          <div className="mt-1 text-2xl font-mono font-semibold tabular-nums text-[var(--accent-amber)]">
            {report.summary.by_severity.warning}
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-[var(--ink-muted)]">
            Field notes, outliers, discrepancies
          </div>
        </div>
        <div className="hud-panel p-4">
          <div className="text-xs text-[var(--ink-muted)]">Informational notes</div>
          <div className="mt-1 text-2xl font-mono font-semibold tabular-nums">
            {report.summary.by_severity.info}
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-[var(--ink-muted)]">
            Schema &amp; metadata observations
          </div>
        </div>
        <div className="hud-panel p-4">
          <div className="text-xs text-[var(--ink-muted)]">Explicit transformations</div>
          <div className="mt-1 text-2xl font-mono font-semibold tabular-nums text-[var(--accent-ice)]">
            {report.summary.total_transformations}
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-[var(--ink-muted)]">
            Zero silent edits
          </div>
        </div>
      </section>

      <section className="hud-panel p-5 space-y-3">
        <h2 className="text-base font-semibold text-[var(--ink-primary)]">
          Paper count reconciliation
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse hairline-table text-sm">
            <thead>
              <tr className="text-xs text-[var(--ink-muted)] bg-[var(--bg-elevated)]">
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
                      className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${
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

      <section className="hud-panel p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--ink-primary)]">
              Traceable findings ({filtered.length} of {report.findings.length})
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Filter by severity, source file, or keyword.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Filter by severity"
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded text-xs font-mono border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--ink-primary)]"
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
              className="px-2.5 py-1.5 rounded text-xs font-mono border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--ink-primary)]"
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
              className="px-3 py-1.5 rounded text-xs border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] min-w-[210px]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse hairline-table text-xs">
            <thead>
              <tr className="text-[var(--ink-muted)] bg-[var(--bg-elevated)]">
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
                <tr
                  key={`${f.file}-${f.rule}-${f.row ?? "na"}-${idx}`}
                  className="hover:bg-[var(--bg-elevated)]"
                >
                  <td className="py-2.5 px-3">
                    <span
                      className={`inline-block px-2 py-0.5 rounded font-mono text-[11px] font-medium ${SEVERITY_STYLES[f.severity]}`}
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
                  <td className="py-2.5 px-3 font-mono text-[var(--accent-ice)]">{f.rule}</td>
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

      <section className="hud-panel p-5 space-y-3">
        <h2 className="text-base font-semibold text-[var(--ink-primary)]">
          Logged pipeline transformations ({report.transformations.length})
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse hairline-table text-xs">
            <thead>
              <tr className="text-[var(--ink-muted)] bg-[var(--bg-elevated)]">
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
                  <td className="py-2.5 px-3 font-mono text-[var(--accent-ice)]">{t.rule}</td>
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
