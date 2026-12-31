import { DiagramConfig } from "../../types/projectAnalytics";
import { Task } from "../../types/task";
import { UserProfile } from "../../types/user";
import DiagramCard from "./DiagramCard";
import Loader from "../loader/Loader";
import styles from "./ProjectAnalytics.module.css";

interface AnalyticsChartsViewProps {
    diagrams: DiagramConfig[] | null;
    visibleDiagrams: DiagramConfig[];
    tasks: Task[];
    members: UserProfile[];
    onOpenSettings: (id: string) => void;
}

const AnalyticsChartsView = ({ diagrams, visibleDiagrams, tasks, members, onOpenSettings }: AnalyticsChartsViewProps) => {
    // risks view doesn't depend on diagrams — only the charts view gates on loading
    if (!diagrams) return <Loader label="Loading diagrams..." variant="section" />;

    return visibleDiagrams.length === 0 ? (
        <p className={styles.empty}>No diagrams to display.</p>
    ) : (
        <div className={styles.grid}>
            {visibleDiagrams.map(diagram => (
                <DiagramCard
                    key={diagram.id}
                    diagram={diagram}
                    tasks={tasks}
                    members={members}
                    onOpenSettings={() => onOpenSettings(diagram.id)}
                />
            ))}
        </div>
    );
};

export default AnalyticsChartsView;
