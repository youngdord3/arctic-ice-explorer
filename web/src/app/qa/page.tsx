import QAInspector from "@/components/QAInspector";
import { readQAReport } from "@/lib/loadStaticData";

export default function QAPage() {
  const report = readQAReport();
  return <QAInspector report={report} />;
}
