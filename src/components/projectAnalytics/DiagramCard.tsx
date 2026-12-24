import { CSSProperties, memo, useMemo, useState } from "react";
import { ScanSearch, Settings } from "lucide-react";
import { ChartDataPoint, DiagramConfig, DiagramFilters } from "../../types/projectAnalytics";
import { ALL_PRIORITIES } from "../../constants/projectAnalytics";
import { TASK_CATEGORIES, TASK_STATUSES, TASK_TYPES, Task } from "../../types/task";
import { UserProfile } from "../../types/user";
import { useProfileStore } from "../../store/profileStore";
import { aggregateDiagramData, getFilteredTasksForDiagram } from "../../utils/projectAnalytics";
import { DATE_RANGE_PRESET_LABELS, resolveEffectiveDateRange } from "../../utils/dateRangePreset";
import DiagramBadges from "./DiagramBadges";
import DiagramChartRenderer from "./DiagramChartRenderer";
import DiagramZoomModal from "./DiagramZoomModal";
import styles from "./DiagramCard.module.css";

interface DiagramCardProps {
    diagram: DiagramConfig;
    tasks: Task[];
    members: UserProfile[];
    onOpenSettings?: () => void;
}

const isNarrowed = <T,>(selected: readonly T[], all: readonly T[]): boolean =>
    selected.length > 0 && !all.every(value => selected.includes(value));

const summarizeFilters = (filters: DiagramFilters, memberUids: string[]): { ranges: string[]; extraCount: number } => {
    const ranges: string[] = [];
    const deadline = resolveEffectiveDateRange(filters.deadlinePreset, filters.deadlineFrom, filters.deadlineTo);
    const created = resolveEffectiveDateRange(filters.createdPreset, filters.createdFrom, filters.createdTo);
    const deadlinePresetLabel = filters.deadlinePreset && filters.deadlinePreset !== "custom"
        ? `${DATE_RANGE_PRESET_LABELS[filters.deadlinePreset]} · ` : "";
    const createdPresetLabel = filters.createdPreset && filters.createdPreset !== "custom"
        ? `${DATE_RANGE_PRESET_LABELS[filters.createdPreset]} · ` : "";
    if (deadline.from || deadline.to) {
        ranges.push(`Due ${deadlinePresetLabel}${deadline.from || "…"} → ${deadline.to || "…"}`);
    }
    if (created.from || created.to) {
        ranges.push(`Created ${createdPresetLabel}${created.from || "…"} → ${created.to || "…"}`);
    }
    const extraCount =
        (deadline.from ? 1 : 0) +
        (deadline.to ? 1 : 0) +
        (created.from ? 1 : 0) +
        (created.to ? 1 : 0) +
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

    const memberUids = useMemo(() => members.map(m => m.uid), [members]);
    const { ranges, extraCount } = useMemo(
        () => summarizeFilters(diagram.filters, memberUids),
        [diagram.filters, memberUids]
    );

    return (
        <article className={styles.card} style={cardStyle}>
            <header className={styles.header}>
                <div className={styles.headerText}>
                    <h3 className={styles.title}>{diagram.name}</h3>
                    <DiagramBadges
                        chartType={diagram.chartType}
                        metric={diagram.metric}
                        ranges={ranges}
                        extraCount={extraCount}
                        totalTasks={totalTasks}
                    />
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
                <DiagramZoomModal
                    diagram={diagram}
                    data={data}
                    ranges={ranges}
                    extraCount={extraCount}
                    totalTasks={totalTasks}
                    onClose={() => setIsExpanded(false)}
                />
            )}
        </article>
    );
};

export default memo(DiagramCard);
