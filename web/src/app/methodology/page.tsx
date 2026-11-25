import { readThicknessAnalysis } from "@/lib/loadStaticData";

export default function MethodologyPage() {
  const analysis = readThicknessAnalysis();

  return (
    <article className="max-w-4xl space-y-8">
      <header className="space-y-2 border-b border-[var(--border-hairline)] pb-6">
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--ink-primary)]">
          Methodology, caveats &amp; attribution
        </h1>
        <p className="text-[15px] text-[var(--ink-secondary)]">
          Scientific rules, statistical choices, and verified discrepancies documented during the
          reproduction of the 2024/25 Cambridge Bay artificial flooding dataset.
        </p>
      </header>

      <section className="surface-panel p-5 space-y-3">
        <h2 className="text-lg font-semibold text-[var(--ink-primary)]">
          1. Sources, license &amp; community credit
        </h2>
        <ul className="space-y-2 text-sm text-[var(--ink-secondary)] list-disc pl-5">
          <li>
            <strong>Independent project notice:</strong> This is an independent open-source
            research tool built to explore and verify public data; it is not affiliated with or
            endorsed by Real Ice.
          </li>
          <li>
            <strong>Dataset:</strong> Real Ice (2026).{" "}
            <em>
              Data collected during the winter and spring 2024/25 by Real Ice in Cambridge Bay,
              Canada
            </em>
            . Zenodo DOI{" "}
            <a
              href="https://doi.org/10.5281/zenodo.19120738"
              target="_blank"
              rel="noreferrer"
              className="font-mono underline text-[var(--ink-primary)]"
            >
              10.5281/zenodo.19120738
            </a>
            . License verified via Zenodo API: <code className="font-mono">CC BY 4.0</code>. Raw
            files are not redistributed in Git; they are fetched directly from Zenodo with MD5
            checksum verification via <code>pipeline/src/fetch_zenodo.py</code>.
          </li>
          <li>
            <strong>Manuscript:</strong> Blanchard-Wrigglesworth, E., Ceccolini, A., et al. (2026).{" "}
            <em>Artificial Flooding Leads to Thicker and Brighter Arctic Sea Ice</em>.{" "}
            <em>Earth&apos;s Future</em>, 14(5). DOI{" "}
            <a
              href="https://doi.org/10.1029/2025EF007894"
              target="_blank"
              rel="noreferrer"
              className="font-mono underline text-[var(--ink-primary)]"
            >
              10.1029/2025EF007894
            </a>{" "}
            (Open Access, CC BY 4.0).
          </li>
          <li>
            <strong>Inuit co-researchers:</strong> Field trials in Cambridge Bay, Nunavut were
            conducted in partnership with co-researchers from the{" "}
            <strong>Ekaluktutiak Hunters &amp; Trappers Organization (EHTO)</strong>.
          </li>
        </ul>
      </section>

      <section className="surface-panel p-5 space-y-3">
        <h2 className="text-lg font-semibold text-[var(--ink-primary)]">
          2. Thickness analysis &amp; polynomial fit rules
        </h2>
        <div className="space-y-2.5 text-sm text-[var(--ink-secondary)]">
          <p>{analysis.metadata.method_note}</p>
          <p>
            <strong>Why filter by Reiced == expected?</strong> During the May 3–15 grid survey, 36
            of 160 boreholes inside treated plots (<code>R1–R8</code>) fell on unflooded or
            single-flooded perimeter points. Keeping them tagged separately reconciles all 5
            treatment groups to within ±1.0 cm of Table 2 while still letting researchers inspect
            them with the <em>Show excluded perimeter points</em> toggle.
          </p>
          <p>
            <strong>No post-hoc tuning:</strong> On the raw May 3–15 window, all 5 treatments match
            Table 2 within ±0.94 cm (Control median is exactly 162.0 cm). Evaluated at midpoint
            2025-05-09, the OLS order-2 polynomial reproduces 4 of 5 groups within ±0.24 cm, while
            Flood-Dec sits at 175.01 ± 2.4 cm (+1.01 cm vs 174 cm; well inside its 95% confidence
            interval). This 0.01 cm offset above 1 cm is documented transparently rather than tuned
            away.
          </p>
        </div>
      </section>

      <section className="surface-panel p-5 space-y-3">
        <h2 className="text-lg font-semibold text-[var(--ink-primary)]">
          3. Key data discoveries &amp; caveats
        </h2>
        <ul className="space-y-2 text-sm text-[var(--ink-secondary)] list-disc pl-5">
          <li>
            <strong>Snow depth reconciliation (934 vs 923):</strong> <code>ice_snow_data_final.csv</code>{" "}
            contains 11 snow-only <code>Marker</code> rows on <code>2025-05-20</code> where{" "}
            <code>Thickness</code> is blank. Separating them yields exactly 923 paired snow
            observations matching the paper.
          </li>
          <li>
            <strong>No public GPS coordinates:</strong> Plots are indexed by <code>Area</code>{" "}
            (<code>C1–C3</code>, <code>R1–R8</code>) and local <code>Point</code> strings. The plot
            overview on the main page is therefore explicitly schematic.
          </li>
          <li>
            <strong>SIMBA sensor channel 240 &amp; C1/C2 swap:</strong> Across all 5 NetCDF files
            (from 4 physical instruments), channels <code>0..239</code> run top-down at 2 cm
            spacing (air → snow → ice → ocean), while channel index <code>240</code> records
            external ambient air temperature and is separated by the loader. Furthermore, the paper
            text attributes the Jan–Feb wildlife-damaged buoy to <code>C2</code> and the relocated
            buoy to <code>C1</code>, whereas Zenodo filenames and <code>README_data.docx</code>{" "}
            label them <code>SIMBA4_C1.nc</code> (Jan–Feb) and <code>SIMBA2_C2.nc</code> (May–Jul).
            We preserve the official Zenodo filenames and flag this discrepancy for the authors.
          </li>
          <li>
            <strong>Relative luminance is not physical albedo:</strong> Upcoming M3 visualizations
            follow the authors&apos; <code>relative_luminance_code.py</code> formulation (weighted
            mean luminance bin normalized to <code>S.CTR = 100</code>) and flag{" "}
            <code>20250704_histogram.csv</code> where <code>Jan+Feb</code> columns are 100% NaN.
          </li>
        </ul>
      </section>

      <section className="surface-panel p-5 space-y-2">
        <h2 className="text-lg font-semibold text-[var(--ink-primary)]">
          4. Current build status
        </h2>
        <p className="text-sm text-[var(--ink-secondary)]">
          <strong>Live in M2:</strong> Thickness Analyzer &amp; Table 2 Reproducibility, Data
          Quality Inspector (57 findings, 12 logged transformations, downloadable CSV/JSON), and
          Methodology &amp; Attribution.{" "}
          <strong>Next milestones:</strong> M3 Luminance Explorer (45 daily histograms matched
          against the authors&apos; original Python script) and M4 SIMBA Temperature Heatmap (Phase
          A temperature profiles before any isotherm ablation calculation).
        </p>
      </section>
    </article>
  );
}
