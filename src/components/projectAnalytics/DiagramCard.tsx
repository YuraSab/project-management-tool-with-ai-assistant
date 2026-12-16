import { memo, useMemo } from "react";
import { Settings } from "lucide-react";
import { ChartDataPoint, DiagramConfig, DiagramFilters, DiagramMetric } from "../../types/projectAnalytics";
import { TASK_CATEGORIES, TASK_PRIORITIES, TASK_STATUSES, TASK_TYPES, Task, TaskPriority } from "../../types/task";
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

const ALL_PRIORITIES: TaskPriority[] = [...TASK_PRIORITIES, "none"];

const isNarrowed = <T,>(selected: readonly T[], all: readonly T[]): boolean =>
    selected.length > 0 && !all.every(value => selected.includes(value));

const summarizeFilters = (filters: DiagramFilters, memberUids: string[]): { ranges: string[]; extraCount: number } => {
    const ranges: string[] = [];
    if (filters.deadlineFrom || filters.deadlineTo) {
        ranges.push(`Due ${filters.deadlineFrom || "…"} → ${filters.deadlineTo || "…"}`);
    }
    if (filters.createdFrom || filters.createdTo) {
        ranges.push(`Created ${filters.createdFrom || "…"} → ${filters.createdTo || "…"}`);
    }
    const extraCount =
        (filters.deadlineFrom ? 1 : 0) +
        (filters.deadlineTo ? 1 : 0) +
        (filters.createdFrom ? 1 : 0) +
        (filters.createdTo ? 1 : 0) +
        (isNarrowed(filters.statuses, TASK_STATUSES) ? 1 : 0) +
        (isNarrowed(filters.priorities, ALL_PRIORITIES) ? 1 : 0) +
        (isNarrowed(filters.types, TASK_TYPES) ? 1 : 0) +
        (isNarrowed(filters.categories, TASK_CATEGORIES) ? 1 : 0) +
        (isNarrowed(filters.memberIds, memberUids) ? 1 : 0) +
        (filters.includeUnassigned ? 0 : 1);
    return { ranges, extraCount };
};

const DiagramCard = ({ diagram, tasks, members, onOpenSettings }: DiagramCardProps) => {
    const { data, totalTasks } = useMemo(() => {
        const filtered = getFilteredTasksForDiagram(tasks, diagram.filters);
        const points: ChartDataPoint[] = aggregateDiagramData(filtered, members, diagram.metric);
        return { data: points, totalTasks: filtered.length };
    }, [tasks, members, diagram.filters, diagram.metric]);

    const { ranges, extraCount } = summarizeFilters(diagram.filters, members.map(m => m.uid));
    const hasAnyFilter = ranges.length > 0 || extraCount > 0;

    return (
        <section className={styles.card}>
            <header className={styles.header}>
                <div className={styles.headerText}>
                    <h3 className={styles.title}>{diagram.name}</h3>
                    <div className={styles.badges}>
                        <span className={styles.badge}>{CHART_TYPE_LABELS[diagram.chartType]}</span>
                        <span className={styles.badge}>{METRIC_LABELS[diagram.metric]}</span>
                        {ranges.map(range => (
                            <span key={range} className={styles.badge}>{range}</span>
                        ))}
                        {extraCount > 0 && (
                            <span className={styles.badge}>{extraCount} filter{extraCount === 1 ? "" : "s"}</span>
                        )}
                        {!hasAnyFilter && (
                            <span className={`${styles.badge} ${styles.badgeMuted}`}>All tasks</span>
                        )}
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
