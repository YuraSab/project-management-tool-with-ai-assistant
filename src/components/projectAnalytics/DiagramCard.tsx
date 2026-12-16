import { memo, useMemo } from "react";
import { Settings } from "lucide-react";
import { ChartDataPoint, DiagramConfig, DiagramMetric } from "../../types/projectAnalytics";
import { Task } from "../../types/task";
import { UserProfile } from "../../types/user";
import { aggregateDiagramData, getFilteredTasksForDiagram } from "../../utils/projectAnalytics";
import DiagramChartRenderer from "./DiagramChartRenderer";
import styles from "./DiagramCard.module.css";

interface DiagramCardProps {
    diagram: DiagramConfig;
    tasks: Task[];
    members: UserProfile[];
    onOpenSettings?: () => void;
}

const METRIC_LABELS: Record<DiagramMetric, string> = {
    status: "Status",
    member: "Member",
    category: "Category",
    type: "Type",
    priority: "Priority",
    deadlines_overall: "Deadlines",
    deadlines_by_member: "Deadlines by Member",
};

const CHART_TYPE_LABELS: Record<DiagramConfig["chartType"], string> = {
    bar: "Bar",
    pie: "Pie",
    donut: "Donut",
    line: "Line",
};

const countActiveFilters = (filters: DiagramConfig["filters"]): number => {
    let count = 0;
    if (filters.deadlineFrom) count += 1;
    if (filters.deadlineTo) count += 1;
    if (filters.createdFrom) count += 1;
    if (filters.createdTo) count += 1;
    count += filters.statuses.length;
    count += filters.priorities.length;
    count += filters.memberIds.length;
    if (filters.includeUnassigned) count += 1;
    count += filters.types.length;
    count += filters.categories.length;
    return count;
};

const DiagramCard = ({ diagram, tasks, members, onOpenSettings }: DiagramCardProps) => {
    const { data, totalTasks } = useMemo(() => {
        const filtered = getFilteredTasksForDiagram(tasks, diagram.filters);
        const points: ChartDataPoint[] = aggregateDiagramData(filtered, members, diagram.metric);
        return { data: points, totalTasks: filtered.length };
    }, [tasks, members, diagram.filters, diagram.metric]);

    const filterCount = countActiveFilters(diagram.filters);

    return (
        <section className={styles.card}>
            <header className={styles.header}>
                <div className={styles.headerText}>
                    <h3 className={styles.title}>{diagram.name}</h3>
                    <div className={styles.badges}>
                        <span className={styles.badge}>{CHART_TYPE_LABELS[diagram.chartType]}</span>
                        <span className={styles.badge}>{METRIC_LABELS[diagram.metric]}</span>
                        <span className={`${styles.badge} ${filterCount === 0 ? styles.badgeMuted : ""}`}>
                            {filterCount === 0 ? "All tasks" : `${filterCount} filter${filterCount === 1 ? "" : "s"}`}
                        </span>
                        <span className={`${styles.badge} ${styles.badgeMuted}`}>{totalTasks} tasks</span>
                    </div>
                </div>
                <button
                    type="button"
                    className={styles.settingsButton}
                    onClick={onOpenSettings}
                    aria-label={`Settings for ${diagram.name}`}
                    title="Diagram settings"
                >
                    <Settings size={20} />
                </button>
            </header>
            <div className={styles.body}>
                <DiagramChartRenderer
                    chartType={diagram.chartType}
                    data={data}
                    stacked={diagram.metric === "deadlines_by_member"}
                />
            </div>
        </section>
    );
};

export default memo(DiagramCard);
