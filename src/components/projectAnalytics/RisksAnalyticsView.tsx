import { RiskItem, RiskReport, RiskSeverity } from "../../types/risk";
import { Task } from "../../types/task";
import { UserProfile } from "../../types/user";
import RisksView from "./RisksView";

interface RisksAnalyticsViewProps {
    report: RiskReport;
    projectId: string;
    tasks: Task[];
    members: UserProfile[];
    hiddenSeverities: RiskSeverity[];
    showEmptyMetrics: boolean;
    onFixTask?: (task: Task, item: RiskItem, reason: string) => void;
    onFixRisk?: (item: RiskItem) => void;
}

// Thin wrapper — RisksView navigates to /board?taskId= itself when a task row opens.
const RisksAnalyticsView = ({ report, projectId, tasks, members, hiddenSeverities, showEmptyMetrics, onFixTask, onFixRisk }: RisksAnalyticsViewProps) => (
    <RisksView
        report={report}
        projectId={projectId}
        tasks={tasks}
        members={members}
        onFixTask={onFixTask}
        onFixRisk={onFixRisk}
        hiddenSeverities={hiddenSeverities}
        showEmptyMetrics={showEmptyMetrics}
    />
);

export default RisksAnalyticsView;
