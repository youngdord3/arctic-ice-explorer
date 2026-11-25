import fs from "node:fs";
import path from "node:path";
import type { QAReport, ThicknessAnalysis } from "@/lib/types";

const DATA_DIR = path.join(process.cwd(), "public", "data");

export function readThicknessAnalysis(): ThicknessAnalysis {
  const raw = fs.readFileSync(path.join(DATA_DIR, "thickness_analysis.json"), "utf-8");
  return JSON.parse(raw) as ThicknessAnalysis;
}

export function readQAReport(): QAReport {
  const raw = fs.readFileSync(path.join(DATA_DIR, "qa_report.json"), "utf-8");
  return JSON.parse(raw) as QAReport;
}
