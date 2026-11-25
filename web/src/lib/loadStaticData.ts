import fs from "node:fs";
import path from "node:path";
import type {
  LuminanceAnalysis,
  QAReport,
  SalinityAnalysis,
  SimbaAnalysis,
  ThicknessAnalysis,
} from "@/lib/types";

const DATA_DIR = path.join(process.cwd(), "public", "data");

function readJson<T>(filename: string): T {
  const raw = fs.readFileSync(path.join(DATA_DIR, filename), "utf-8");
  return JSON.parse(raw) as T;
}

export function readThicknessAnalysis(): ThicknessAnalysis {
  return readJson<ThicknessAnalysis>("thickness_analysis.json");
}

export function readLuminanceAnalysis(): LuminanceAnalysis {
  return readJson<LuminanceAnalysis>("luminance_analysis.json");
}

export function readSimbaAnalysis(): SimbaAnalysis {
  return readJson<SimbaAnalysis>("simba_analysis.json");
}

export function readSalinityAnalysis(): SalinityAnalysis {
  return readJson<SalinityAnalysis>("salinity_analysis.json");
}

export function readQAReport(): QAReport {
  return readJson<QAReport>("qa_report.json");
}
