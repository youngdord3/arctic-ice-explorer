import MissionOverview from "@/components/MissionOverview";
import { readQAReport, readThicknessAnalysis } from "@/lib/loadStaticData";

export default function HomePage() {
  const thickness = readThicknessAnalysis();
  const qa = readQAReport();
  return <MissionOverview thickness={thickness} qa={qa} />;
}
