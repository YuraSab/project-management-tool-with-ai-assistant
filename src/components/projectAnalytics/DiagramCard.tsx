import { CSSProperties, memo, useEffect, useMemo, useState } from "react";
import { ScanSearch, Settings, X } from "lucide-react";
import { ChartDataPoint, DiagramConfig, DiagramFilters, DiagramMetric } from "../../types/projectAnalytics";
import { TASK_CATEGORIES, TASK_PRIORITIES, TASK_STATUSES, TASK_TYPES, Task, TaskPriority } from "../../types/task";
import { UserProfile } from "../../types/user";
import { useProfileStore } from "../../store/profileStore";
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
        (filters.includeUnassigned ? 0 : 1) +
        (filters.includeNoType === false ? 1 : 0) +
        (filters.includeNoCategory === false ? 1 : 0) +
        (filters.includeNoPriority === false ? 1 : 0) +
        (filters.includeNoDeadline === false ? 1 : 0);
    return { ranges, extraCount };
};

const DiagramCard = ({ diagram, tasks, members, onOpenSettings }: DiagramCardProps) => {
    const [isExpanded, setIsExpanded] = useState(false);
    const highlightColor = useProfileStore((state) => state.profile?.highlightColor);
    
    const cardStyle = highlightColor
        ? ({ "--accent": `var(--color-${highlightColor})` } as CSSProperties)
        : undefined;
    
        const { data, totalTasks } = useMemo(() => {
        const filtered = getFilteredTasksForDiagram(tasks, diagram.filters);
        const points: ChartDataPoint[] = aggregateDiagramData(filtered, members, diagram.metric);
        return { data: points, totalTasks: filtered.length };
    }, [tasks, members, diagram.filters, diagram.metric]);

    const { ranges, extraCount } = summarizeFilters(diagram.filters, members.map(m => m.uid));
    const hasAnyFilter = ranges.length > 0 || extraCount > 0;

    // ======== EXPANDED OVERLAY: ESC TO CLOSE + SCROLL LOCK ========
    useEffect(() => {
        if (!isExpanded) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") setIsExpanded(false);
        };
        document.addEventListener("keydown", onKeyDown);
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            document.removeEventListener("keydown", onKeyDown);
            document.body.style.overflow = previousOverflow;
        };
    }, [isExpanded]);

    return (
        <section className={styles.card} style={cardStyle}>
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
                <div className={styles.headerActions}>
                    <button
                        type="button"
                        className={styles.expandButton}
                        onClick={() => setIsExpanded(true)}
                        aria-label={`Expand ${diagram.name}`}
                        title="Expand diagram"
                    >
                        <ScanSearch size={18} />
                    </button>
                    <button
                        type="button"
                        className={styles.settingsButton}
                        onClick={onOpenSettings}
                        aria-label={`Settings for ${diagram.name}`}
                        title="Diagram settings"
                    >
                        <Settings size={20} />
                    </button>
                </div>
            </header>
            <div className={styles.body}>
                <DiagramChartRenderer
                    chartType={diagram.chartType}
                    data={data}
                />
            </div>
            {isExpanded && (
                <div className={styles.overlayBackdrop} onClick={() => setIsExpanded(false)}>
                    <div
                        className={styles.overlay}
                        role="dialog"
                        aria-modal="true"
                        aria-label={`Expanded view of ${diagram.name}`}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <header className={styles.overlayHeader}>
                            <div className={styles.overlayHeaderText}>
                                <h3 className={styles.overlayTitle}>{diagram.name}</h3>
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
                                className={styles.closeButton}
                                onClick={() => setIsExpanded(false)}
                                aria-label="Close expanded view"
                                title="Close"
                            >
                                <X size={22} />
                            </button>
                        </header>
                        <div className={styles.overlayBody}>
                            <DiagramChartRenderer
                                chartType={diagram.chartType}
                                data={data}
                                expanded
                            />
                        </div>
                    </div>
                </div>
            )}
        </section>
    );
};

export default memo(DiagramCard);
