import { readThicknessAnalysis } from "@/lib/loadStaticData";

export default function MethodologyPage() {
  const analysis = readThicknessAnalysis();

  return (
    <article className="max-w-4xl space-y-6">
      <header className="space-y-2.5 pb-4">
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-[var(--ink-primary)]">
          Methodology, caveats &amp; attribution
        </h1>
        <p className="text-sm sm:text-base text-[var(--ink-secondary)]">
          Statistical rules, licensing, and field discrepancies documented while reproducing the
          2024/25 Cambridge Bay artificial flooding dataset.
        </p>
      </header>

      <section className="hud-panel p-6 space-y-3 text-sm text-[var(--ink-secondary)] leading-relaxed">
        <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
          1. Sources, license &amp; community credit
        </h2>
        <p>
          This is an independent open-source scientific project and is not affiliated with or
          endorsed by Real Ice. All measurements come from{" "}
          <em>
            Data collected during the winter and spring 2024/25 by Real Ice in Cambridge Bay,
            Canada
          </em>{" "}
          on Zenodo (
          <a
            href="https://doi.org/10.5281/zenodo.19120738"
            target="_blank"
            rel="noreferrer"
            className="font-mono underline text-[var(--accent-blue)]"
          >
            10.5281/zenodo.19120738
          </a>
          , licensed <code className="font-mono">CC BY 4.0</code>). Raw archive files remain out of
          Git and are downloaded locally via <code>pipeline/src/fetch_zenodo.py</code>.
        </p>
        <p>
          Published reference: Blanchard-Wrigglesworth, E., Ceccolini, A., et al. (2026),{" "}
          <em>Artificial Flooding Leads to Thicker and Brighter Arctic Sea Ice</em>,{" "}
          <em>Earth&apos;s Future</em> 14(5), DOI{" "}
          <a
            href="https://doi.org/10.1029/2025EF007894"
            target="_blank"
            rel="noreferrer"
            className="font-mono underline text-[var(--accent-blue)]"
          >
            10.1029/2025EF007894
          </a>
          . Field work in Cambridge Bay, Nunavut was conducted in partnership with co-researchers
          from the Ekaluktutiak Hunters &amp; Trappers Organization (EHTO).
        </p>
      </section>

      <section className="hud-panel p-6 space-y-2.5 text-sm text-[var(--ink-secondary)] leading-relaxed">
        <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
          2. Statistical rules &amp; reproducibility verification
        </h2>
        <p>{analysis.metadata.method_note}</p>
        <p>
          All five treatment means over May 3–15 reproduce Table 2 within 0.94 cm, and the Control
          median equals 162.0 cm verbatim. Every published Table 2 value falls inside the 95%
          Student-t confidence interval of the order-2 polynomial evaluated at midpoint{" "}
          <code>2025-05-09</code>. Relative luminance series match{" "}
          <code>relative_luminance_code.py</code> to <code>&lt; 1e-3</code> across May 23 to Jul 3,
          checked by 30 automated tests.
        </p>
      </section>

      <section className="hud-panel p-6 space-y-3 text-sm text-[var(--ink-secondary)] leading-relaxed">
        <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
          3. Verified data caveats
        </h2>
        <ul className="space-y-2.5 list-disc pl-5">
          <li>
            The Cambridge Bay study grid is anchored at <code>69.1°N, 105°W</code> (~7 km SE of
            CHARS and town), while the placement of the 11 circular plots (r = 100 m) inside the
            grid is schematic because public Zenodo CSVs do not include per-borehole GPS
            coordinates.
          </li>
          <li>
            Relative luminance is not physical broadband albedo. Values derive from
            gamma-linearized DJI FC9113 RGB orthomosaics baselined to <code>S.CTR = 100</code>. On{" "}
            <code>2025-07-04</code>, the <code>Jan+Feb</code> column is 100% NaN in the source CSV;
            a dataset author confirmed this is expected due to partial drone flight coverage leaving
            the Jan+Feb sector uncovered that day.
          </li>
          <li>
            In the SIMBA NetCDF files, channel index 240 records external ambient air temperature
            and is plotted separately from the 240-thermistor vertical string. Official Zenodo
            filenames (<code>SIMBA4_C1.nc</code> in Jan–Feb, <code>SIMBA2_C2.nc</code> in May–Jul)
            match <code>README_data.docx</code> and the paper&apos;s Figure 12 caption; author
            correspondence indicates the swapped <code>C1</code>/<code>C2</code> labels in the{" "}
            <em>Data and Methods</em> paragraph are a likely manuscript typo (pending team
            confirmation).
          </li>
          <li>
            Reconciled totals match the paper: 1,040 ice thickness measurements, 923 paired snow
            depths (934 raw rows minus 11 snow-only Marker rows on 20-May-25), and 59 salinity
            cores.
          </li>
        </ul>
      </section>
    </article>
  );
}
