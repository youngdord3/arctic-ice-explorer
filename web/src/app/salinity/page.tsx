import SalinityExplorer from "@/components/SalinityExplorer";
import { readSalinityAnalysis } from "@/lib/loadStaticData";

export default function SalinityPage() {
  const data = readSalinityAnalysis();
  return <SalinityExplorer data={data} />;
}
