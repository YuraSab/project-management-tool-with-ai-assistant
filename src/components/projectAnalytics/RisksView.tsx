import { useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronDown, Info, Layers, Lightbulb, OctagonAlert, Sparkles, TriangleAlert } from "lucide-react";
import { RiskCategory, RiskItem, RiskReport, RiskSeverity } from "../../types/risk";
import { ChartDataPoint } from "../../types/projectAnalytics";
import { Task } from "../../types/task";
import { UserProfile } from "../../types/user";
import { CustomUserIcon } from "../../ui";
import { getTime } from "../../utils/dateFormat";
import DiagramChartRenderer from "./DiagramChartRenderer";
import RiskTaskRow from "./RiskTaskRow";
import styles from "./RisksView.module.css";

interface RisksViewProps {
    report: RiskReport;
    projectId: string;
    tasks: Task[];
    members: UserProfile[];
    // Step 5: opens the unified AI chat with a prefilled fix prompt
    onFixTask?: (task: Task, item: RiskItem, reason: string) => void;
    // bulk variant — one prompt covering every affected task/member of the subcategory
    onFixRisk?: (item: RiskItem) => void;
    // v1 filters: severities hidden entirely + empty-metric rows suppressed
    hiddenSeverities?: RiskSeverity[];
    showEmptyMetrics?: boolean;
}

// shared lookups for the expandable affected lists
interface TaskContext {
    tasksById: Map<string, Task>;
    loadsByMember: Map<string, number>;
    members: UserProfile[];
    onOpenTask: (task: Task) => void;
    onFixTask?: (task: Task, item: RiskItem, reason: string) => void;
    onFixRisk?: (item: RiskItem) => void;
    nowMs: number;
}

const SEVERITY_ORDER: RiskSeverity[] = ["critical", "warning", "info"];

const SEVERITY_META: Record<RiskSeverity, { label: string; icon: typeof TriangleAlert }> = {
    critical: { label: "Critical", icon: OctagonAlert },
    warning: { label: "Warning", icon: TriangleAlert },
    info: { label: "Info", icon: Info },
};

// same palette as the segmented bar / section icons
const SEVERITY_HEX: Record<RiskSeverity, string> = {
    critical: "#ef4444",
    warning: "#f59e0b",
    info: "#3b82f6",
};

// calm baseline segment — "everything else is fine"
const BASELINE_COLOR = "#10b981";

// health score bands — aligned with the risk severity palette
const healthTone = (score: number): "good" | "warn" | "bad" =>
    score >= 80 ? "good" : score >= 50 ? "warn" : "bad";

const HEALTH_TONE_COLOR: Record<ReturnType<typeof healthTone>, string> = {
    good: "#10b981",
    warn: "#f59e0b",
    bad: "#ef4444",
};

const DAY_MS = 24 * 60 * 60 * 1000;
const daysAgo = (timeMs: number, nowMs: number): number =>
    timeMs > 0 ? Math.max(0, Math.floor((nowMs - timeMs) / DAY_MS)) : 0;

// why a single task is flagged in this category — mirrors the analyzer's checks
const taskReason = (item: RiskItem, task: Task, ctx: TaskContext): string => {
    switch (item.id as RiskCategory) {
        case "unassigned_tasks":
            return "No assignee — ownership is unclear";
        case "overdue_tasks": {
            const end = getTime(task.endDate);
            const days = daysAgo(end, ctx.nowMs);
            return `Deadline passed${days > 0 ? ` ${days}d ago` : ""} — still not done`;
        }
        case "blocked_tasks": {
            // missing blocker tasks count as active — same rule as getBlockerStats
            const active = (task.blockedBy ?? []).filter(id => ctx.tasksById.get(id)?.status !== "done").length;
            return `Blocked by ${active} unfinished ${active === 1 ? "task" : "tasks"}`;
        }
        case "missing_deadlines":
            return "No end date — slippage won't be visible";
        case "high_priority_share":
            return "High priority — adds to the top-band load";
        case "stale_tasks": {
            const lastActivity = getTime(task.updatedAt) || getTime(task.createdAt);
            return `No updates for ${daysAgo(lastActivity, ctx.nowMs)}d`;
        }
        default:
            return item.description;
    }
};

const memberReason = (item: RiskItem, memberId: string, ctx: TaskContext): string => {
    const load = ctx.loadsByMember.get(memberId) ?? 0;
    switch (item.id as RiskCategory) {
        case "overloaded_members":
            return `${load} active tasks — limit is ${item.threshold ?? "?"}`;
        case "idle_members":
            return "No active tasks assigned";
        default:
            return item.description;
    }
};

const MemberRow = ({ memberId, reason, members }: { memberId: string; reason: string; members: UserProfile[] }) => {
    const profile = members.find(m => m.uid === memberId);
    return (
        <div className={styles.memberItem}>
            {profile ? (
                <CustomUserIcon title={profile.displayName} backgroundColor={profile.iconColor} size={30} fontSize={16} />
            ) : (
                <span className={styles.memberFallback}>{memberId.slice(0, 2).toUpperCase()}</span>
            )}
            <div className={styles.memberText}>
                <span className={styles.memberName}>{profile?.displayName || profile?.email || memberId}</span>
                <span className={styles.memberReason}>{reason}</span>
            </div>
        </div>
    );
};

// one chart + copy row per active risk subcategory, with an expandable affected list
const RiskRow = ({ item, severity, ctx }: { item: RiskItem; severity: RiskSeverity; ctx: TaskContext }) => {
    const [expanded, setExpanded] = useState(false);
    const total = item.shareTotal ?? 0;
    const share = total > 0 ? item.count / total : 0;
    const pct = Math.round(share * 100);
    const unit = item.taskIds.length === 0 ? "members" : "tasks";

    // violation-vs-baseline donut: affected slice vs calm remainder
    const chartData: ChartDataPoint[] = [
        { key: "affected", label: item.title, value: item.count, color: SEVERITY_HEX[severity] },
        { key: "baseline", label: "Remaining", value: Math.max(0, total - item.count), color: BASELINE_COLOR },
    ];

    // deleted tasks drop out of the list instead of rendering empty rows
    const tasks = item.taskIds.map(id => ctx.tasksById.get(id)).filter((t): t is Task => !!t);
    const hasAffected = tasks.length > 0 || item.memberIds.length > 0;

    return (
        <div className={styles.riskRow} data-severity={severity}>
            <div className={styles.rowMain}>
                <div className={styles.rowChart}>
                    <DiagramChartRenderer
                        chartType="donut"
                        data={chartData}
                        compact
                        centerLabel={`${pct}%`}
                    />
                </div>
                <div className={styles.rowText}>
                    <div className={styles.rowHead}>
                        <span className={styles.rowTitle}>{item.title}</span>
                        <span className={styles.metricChip}>
                            {item.count} of {total} {unit} · {pct}%
                        </span>
                        {ctx.onFixRisk && (
                            <button
                                type="button"
                                className={`${styles.iconBtn} ${styles.iconBtnFix} ${styles.rowFixBtn}`}
                                onClick={() => ctx.onFixRisk!(item)}
                                title={`AI fix — all ${item.count} affected`}
                                aria-label={`AI fix for ${item.title}`}
                            >
                                <Sparkles size={15} />
                            </button>
                        )}
                    </div>
                    {item.threshold != null && item.threshold > 0 && (
                        <p className={styles.gaugeContext}>
                            Limit {item.threshold} — measured {item.value ?? item.count}
                        </p>
                    )}
                    <p className={styles.itemDescription}>{item.description}</p>
                    <div className={styles.recoBox}>
                        <Lightbulb size={14} className={styles.recoIcon} aria-hidden />
                        <p className={styles.itemRecommendation}>{item.recommendation}</p>
                    </div>
                </div>
            </div>
            {hasAffected && (
                <>
                    <button
                        type="button"
                        className={styles.expandToggle}
                        onClick={() => setExpanded(prev => !prev)}
                        aria-expanded={expanded}
                    >
                        <ChevronDown size={15} className={`${styles.expandChevron} ${expanded ? styles.chevronOpen : ""}`} />
                        {expanded ? "Hide" : "Show"} {item.count} affected
                    </button>
                    {expanded && (
                        <div className={styles.affectedList}>
                            {tasks.map(task => {
                                const reason = taskReason(item, task, ctx);
                                return (
                                    <RiskTaskRow
                                        key={task.id}
                                        task={task}
                                        reason={reason}
                                        members={ctx.members}
                                        onOpen={ctx.onOpenTask}
                                        onFix={ctx.onFixTask ? (t) => ctx.onFixTask!(t, item, reason) : undefined}
                                    />
                                );
                            })}
                            {item.memberIds.map(memberId => (
                                <MemberRow
                                    key={memberId}
                                    memberId={memberId}
                                    reason={memberReason(item, memberId, ctx)}
                                    members={ctx.members}
                                />
                            ))}
                        </div>
                    )}
                </>
            )}
        </div>
    );
};

const RiskSection = ({ severity, items, defaultOpen, ctx, showEmptyMetrics }: { severity: RiskSeverity; items: RiskItem[]; defaultOpen: boolean; ctx: TaskContext; showEmptyMetrics: boolean }) => {
    const [open, setOpen] = useState(defaultOpen);
    const { label, icon: Icon } = SEVERITY_META[severity];
    const affected = items.reduce((sum, item) => sum + item.count, 0);
    const activeItems = items.filter(item => item.count > 0);

    // "Show empty metrics" off → a severity group with nothing affected disappears entirely
    if (!showEmptyMetrics && affected === 0) return null;

    return (
        <section className={styles.section} data-severity={severity}>
            <button
                type="button"
                className={styles.sectionHeader}
                onClick={() => setOpen(prev => !prev)}
                aria-expanded={open}
            >
                <Icon size={18} className={styles.sectionIcon} />
                <span className={styles.sectionTitle}>{label}</span>
                <span className={styles.countBadge}>{items.length}</span>
                <span
                    className={styles.affected}
                    title="Tasks and members can be counted in more than one severity group"
                >
                    <Layers size={13} aria-hidden />
                    {affected} affected
                </span>
                <ChevronDown size={16} className={`${styles.chevron} ${open ? styles.chevronOpen : ""}`} />
            </button>
            {open && (activeItems.length === 0 ? (
                <p className={styles.sectionEmpty}>No {label.toLowerCase()} risks detected.</p>
            ) : (
                <div className={styles.riskRows}>
                    {activeItems.map(item => (
                        <RiskRow key={item.id} item={item} severity={severity} ctx={ctx} />
                    ))}
                </div>
            ))}
        </section>
    );
};

const RisksView = ({ report, projectId, tasks, members, onFixTask, onFixRisk, hiddenSeverities = [], showEmptyMetrics = true }: RisksViewProps) => {
    const navigate = useNavigate();
    const { healthScore, bySeverity, totalCount } = report;
    const tone = healthTone(healthScore);
    const toneColor = HEALTH_TONE_COLOR[tone];

    // SVG ring: circumference fraction = score/100
    const R = 26;
    const CIRCUMFERENCE = 2 * Math.PI * R;
    const dashOffset = CIRCUMFERENCE * (1 - healthScore / 100);

    const hasRisks = totalCount > 0;

    // ?taskId= is consumed by Project.tsx (opens TaskEdit, strips the param);
    // route straight to the board so the edit panel is actually mounted
    const openTask = useCallback((task: Task) => {
        navigate(`/projects/${projectId}/board?taskId=${task.id}`);
    }, [navigate, projectId]);

    const ctx = useMemo<TaskContext>(() => {
        const tasksById = new Map(tasks.map(t => [t.id, t]));
        // active load per member — same todo/in_progress rule as the analyzer
        const loadsByMember = new Map<string, number>();
        tasks.forEach(t => {
            if (t.status !== "todo" && t.status !== "in_progress") return;
            (t.assignedMembers ?? []).forEach(id => {
                loadsByMember.set(id, (loadsByMember.get(id) ?? 0) + 1);
            });
        });
        return { tasksById, loadsByMember, members, onOpenTask: openTask, onFixTask, onFixRisk, nowMs: report.generatedAt };
    }, [tasks, members, report.generatedAt, openTask, onFixTask, onFixRisk]);

    return (
        <div className={styles.risksView}>
            <header className={styles.header}>
                <div className={styles.scoreWrap} title={`Health score: ${healthScore}/100`}>
                    <svg viewBox="0 0 64 64" className={styles.scoreRing} role="img" aria-label={`Health score ${healthScore} out of 100`}>
                        <circle cx="32" cy="32" r={R} className={styles.scoreTrack} />
                        <circle
                            cx="32"
                            cy="32"
                            r={R}
                            className={styles.scoreArc}
                            stroke={toneColor}
                            strokeDasharray={CIRCUMFERENCE}
                            strokeDashoffset={dashOffset}
                        />
                    </svg>
                    <div className={styles.scoreInner}>
                        <span className={styles.scoreValue} style={{ color: toneColor }}>{healthScore}</span>
                        <span className={styles.scoreLabel}>/ 100</span>
                    </div>
                </div>
                <div className={styles.headerText}>
                    <h2 className={styles.title}>Current Risks</h2>
                    <p className={styles.subtitle}>
                        {hasRisks
                            ? `${totalCount} risk${totalCount === 1 ? "" : "s"} detected across the project.`
                            : "No risks detected — the project looks healthy."}
                    </p>
                </div>
            </header>

            <div
                className={styles.riskBar}
                role="img"
                aria-label={hasRisks ? `Risk distribution: ${SEVERITY_ORDER.map(s => `${bySeverity[s].length} ${s}`).join(", ")}` : "No risks"}
            >
                {!hasRisks ? (
                    <div className={styles.segment} data-severity="none" style={{ flexGrow: 1 }} title="No risks detected" />
                ) : (
                    SEVERITY_ORDER.map(severity => {
                        const items = bySeverity[severity];
                        if (items.length === 0) return null;
                        const affected = items.reduce((sum, item) => sum + item.count, 0);
                        return (
                            <div
                                key={severity}
                                className={styles.segment}
                                data-severity={severity}
                                style={{ flexGrow: items.length }}
                                title={`${SEVERITY_META[severity].label}: ${items.length} risk${items.length === 1 ? "" : "s"}, ${affected} affected`}
                            />
                        );
                    })
                )}
            </div>

            <div className={styles.sections}>
                {SEVERITY_ORDER
                    .filter(severity => !hiddenSeverities.includes(severity))
                    .map(severity => (
                        <RiskSection
                            key={severity}
                            severity={severity}
                            items={bySeverity[severity]}
                            defaultOpen={severity === "critical" && bySeverity[severity].length > 0}
                            ctx={ctx}
                            showEmptyMetrics={showEmptyMetrics}
                        />
                    ))}
            </div>
        </div>
    );
};

export default RisksView;
