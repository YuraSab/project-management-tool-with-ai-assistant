import { DiagramConfig, DiagramMetric } from "../../types/projectAnalytics";
import { METRIC_LABELS } from "../../constants/projectAnalytics";
import styles from "./DiagramCard.module.css";

const CHART_TYPE_LABELS: Record<DiagramConfig["chartType"], string> = {
    bar: "Bar",
    pie: "Pie",
    donut: "Donut",
    line: "Line",
};

interface DiagramBadgesProps {
    chartType: DiagramConfig["chartType"];
    metric: DiagramMetric;
    ranges: string[];
    extraCount: number;
    totalTasks: number;
}

const DiagramBadges = ({ chartType, metric, ranges, extraCount, totalTasks }: DiagramBadgesProps) => {
    const hasAnyFilter = ranges.length > 0 || extraCount > 0;
    return (
        <div className={styles.badges}>
            <span className={styles.badge}>{CHART_TYPE_LABELS[chartType]}</span>
            <span className={styles.badge}>{METRIC_LABELS[metric]}</span>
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
    );
};

export default DiagramBadges;
