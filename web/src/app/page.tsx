import ThicknessExplorer from "@/components/ThicknessExplorer";
import { readThicknessAnalysis } from "@/lib/loadStaticData";

export default function HomePage() {
  const analysis = readThicknessAnalysis();
  return <ThicknessExplorer analysis={analysis} />;
}
