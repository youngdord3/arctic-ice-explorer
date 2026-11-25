import { BookOpen } from "lucide-react";
import { readThicknessAnalysis } from "@/lib/loadStaticData";

export default function MethodologyPage() {
  const analysis = readThicknessAnalysis();

  return (
    <article className="max-w-4xl space-y-6">
      <header className="space-y-2.5 pb-4">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] text-xs font-semibold">
          <BookOpen className="w-3.5 h-3.5" />
          <span>Scientific Provenance &amp; Guardrails</span>
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-[var(--ink-primary)]">
          Methodology, caveats &amp; attribution
        </h1>
        <p className="text-sm sm:text-base text-[var(--ink-secondary)]">
          Statistical rules, licensing, and verified discrepancies documented during the
          reproduction of the 2024/25 Cambridge Bay artificial flooding dataset.
        </p>
      </header>

      <section className="hud-panel p-6 space-y-3">
        <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
          1. Sources, license &amp; community credit
        </h2>
        <ul className="space-y-2 text-sm text-[var(--ink-secondary)] list-disc pl-5">
          <li>
            <strong className="text-[var(--ink-primary)]">Independent project notice:</strong>{" "}
            Independent open-source scientific platform; not affiliated with or endorsed by Real
            Ice.
          </li>
          <li>
            <strong className="text-[var(--ink-primary)]">Dataset:</strong> Real Ice (2026).{" "}
            <em>
              Data collected during the winter and spring 2024/25 by Real Ice in Cambridge Bay,
              Canada
            </em>
            . Zenodo DOI{" "}
            <a
              href="https://doi.org/10.5281/zenodo.19120738"
              target="_blank"
              rel="noreferrer"
              className="font-mono underline text-[var(--accent-blue)]"
            >
              10.5281/zenodo.19120738
            </a>{" "}
            (<code className="font-mono">CC BY 4.0</code>, verified via Zenodo REST API). Raw files
            stay gitignored and are reproduced locally via <code>pipeline/src/fetch_zenodo.py</code>.
          </li>
          <li>
            <strong className="text-[var(--ink-primary)]">Manuscript:</strong>{" "}
            Blanchard-Wrigglesworth, E., Ceccolini, A., et al. (2026).{" "}
            <em>Artificial Flooding Leads to Thicker and Brighter Arctic Sea Ice</em>.{" "}
            <em>Earth&apos;s Future</em>, 14(5). DOI{" "}
            <a
              href="https://doi.org/10.1029/2025EF007894"
              target="_blank"
              rel="noreferrer"
              className="font-mono underline text-[var(--accent-blue)]"
            >
              10.1029/2025EF007894
            </a>
            .
          </li>
          <li>
            <strong className="text-[var(--ink-primary)]">Inuit co-researchers:</strong> Field work
            in Cambridge Bay, Nunavut was carried out in partnership with co-researchers from the{" "}
            <strong className="text-[var(--ink-primary)]">
              Ekaluktutiak Hunters &amp; Trappers Organization (EHTO)
            </strong>
            .
          </li>
        </ul>
      </section>

      <section className="hud-panel p-6 space-y-2.5 text-sm text-[var(--ink-secondary)]">
        <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
          2. Statistical rules &amp; reproducibility verification
        </h2>
        <p>{analysis.metadata.method_note}</p>
        <p>
          All 5 treatment means over May 3–15 reproduce Table 2 within ±0.94 cm (Control median =
          162.0 cm exact match). All 5 Table 2 values lie inside the 95% Student-t CI of the
          order-2 polynomial evaluated at midpoint <code>2025-05-09</code>. Luminance series match{" "}
          <code>relative_luminance_code.py</code> to <code>&lt; 1e-3</code> across the May 23 – Jul
          3 window (verified by 30 automated <code>pytest</code> checks).
        </p>
      </section>

      <section className="hud-panel p-6 space-y-2.5 text-sm text-[var(--ink-secondary)]">
        <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
          3. Verified data caveats
        </h2>
        <ul className="space-y-2 list-disc pl-5">
          <li>
            <strong className="text-[var(--ink-primary)]">Schematic map circles:</strong> The
            Cambridge Bay study site is geographically anchored at <code>69.1°N, 105°W</code> (~7 km
            SE of CHARS/town), while the internal placement of the 11 circular plots (r = 100 m) is
            schematic because public Zenodo CSVs do not carry GPS coordinates.
          </li>
          <li>
            <strong className="text-[var(--ink-primary)]">Relative luminance ≠ albedo:</strong>{" "}
            Derived from gamma-linearized DJI FC9113 RGB orthomosaics baselined to{" "}
            <code>S.CTR = 100</code>. On <code>2025-07-04</code>, <code>Jan+Feb</code> is 100% NaN.
          </li>
          <li>
            <strong className="text-[var(--ink-primary)]">
              SIMBA channel 240 &amp; C1/C2 filename discrepancy:
            </strong>{" "}
            Channel index 240 tracks external ambient air temperature and is separated from the
            240-thermistor vertical string. Official Zenodo filenames (<code>SIMBA4_C1.nc</code>{" "}
            Jan–Feb, <code>SIMBA2_C2.nc</code> May–Jul) are preserved verbatim while documenting
            that the paper text swaps <code>C1</code> and <code>C2</code>.
          </li>
          <li>
            <strong className="text-[var(--ink-primary)]">Count reconciliations:</strong> 1,040 ice
            thickness obs (exact), 923 paired snow obs (934 raw minus 11 snow-only Marker rows on
            20-May-25), and 59 salinity cores (exact).
          </li>
        </ul>
      </section>
    </article>
  );
}
