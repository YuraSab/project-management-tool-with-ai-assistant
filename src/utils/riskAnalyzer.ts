import { Task } from "../types/task";
import { UserProfile } from "../types/user";
import { RiskCategory, RiskItem, RiskReport, RiskRuleConfig, RiskSeverity, RiskThresholds } from "../types/risk";
import { getTime } from "./dateFormat";
import { getBlockerStats } from "./taskDependencies";

export const DEFAULT_RISK_THRESHOLDS: RiskThresholds = {
    // flag once this many active tasks have no assignee
    unassigned_tasks: { enabled: true, limit: 1 },
    // flag tasks overdue by at least N days (0 = any past deadline)
    overdue_tasks: { enabled: true, limit: 0 },
    // flag tasks with at least N unfinished blockers
    blocked_tasks: { enabled: true, limit: 1 },
    // flag members with more than N active tasks
    overloaded_members: { enabled: true, limit: 5 },
    // flag when high-priority share of active tasks exceeds N percent
    high_priority_share: { enabled: true, limit: 40 },
    // flag when tasks without deadline exceed N percent of active tasks (0 = any)
    missing_deadlines: { enabled: true, limit: 0 },
    // flag once this many members have zero active tasks
    idle_members: { enabled: true, limit: 1 },
    // flag active tasks not updated for N days
    stale_tasks: { enabled: true, limit: 14 },
};

// flat health-score penalty per reported item — not user-configurable (Step 4)
const HEALTH_PENALTY: Record<RiskSeverity, number> = { critical: 20, warning: 10, info: 4 };

// "Active" = still moving through the board. Done/declined tasks are closed
// out and never counted as risks (declined tasks are intentionally inactive).
const ACTIVE_STATUSES = new Set<Task["status"]>(["todo", "in_progress"]);

const isActiveTask = (task: Task): boolean => ACTIVE_STATUSES.has(task.status);

const DAY_MS = 24 * 60 * 60 * 1000;

const endOfDayMs = (date: Task["endDate"]): number => {
    const d = new Date(getTime(date));
    if (isNaN(d.getTime())) return 0;
    d.setHours(23, 59, 59, 999);
    return d.getTime();
};

const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? "" : "s"}`;

const makeItem = (
    id: RiskItem["id"],
    severity: RiskSeverity,
    title: string,
    description: string,
    recommendation: string,
    taskIds: string[] = [],
    memberIds: string[] = [],
    gauge?: { value: number; threshold: number }
): RiskItem => ({
    id,
    severity,
    title,
    description,
    recommendation,
    count: taskIds.length + memberIds.length,
    taskIds,
    memberIds,
    ...(gauge ? { value: gauge.value, threshold: gauge.threshold } : {}),
});

export const analyzeRisks = (
    tasks: Task[],
    members: UserProfile[],
    thresholds: RiskThresholds = DEFAULT_RISK_THRESHOLDS,
    now: Date = new Date()
): RiskReport => {
    const nowMs = now.getTime();
    const activeTasks = (tasks ?? []).filter(isActiveTask);
    const items: RiskItem[] = [];
    // saved configs may be partial — always fall back to defaults per rule
    const rule = (id: RiskCategory): RiskRuleConfig => thresholds[id] ?? DEFAULT_RISK_THRESHOLDS[id];

    // ---- task-level checks ----

    const unassigned = activeTasks.filter(t => (t.assignedMembers?.length ?? 0) === 0);
    const unassignedCfg = rule("unassigned_tasks");
    if (unassignedCfg.enabled && unassigned.length >= unassignedCfg.limit) {
        items.push(makeItem(
            "unassigned_tasks",
            "warning",
            "Unassigned tasks",
            `${plural(unassigned.length, "active task")} ${unassigned.length === 1 ? "has" : "have"} no assignee.`,
            "Assign an owner or move the task to the backlog.",
            unassigned.map(t => t.id)
        ));
    }

    const overdueCfg = rule("overdue_tasks");
    const overdueGraceMs = overdueCfg.limit * DAY_MS;
    const overdue = activeTasks.filter(t => !!t.endDate && endOfDayMs(t.endDate) + overdueGraceMs < nowMs);
    if (overdueCfg.enabled && overdue.length > 0) {
        items.push(makeItem(
            "overdue_tasks",
            "critical",
            "Overdue tasks",
            `${plural(overdue.length, "task")} ${overdue.length === 1 ? "is" : "are"} past the deadline${overdueCfg.limit > 0 ? ` by ${overdueCfg.limit}+ days` : ""} and not done.`,
            "Renegotiate deadlines, split the work, or escalate blockers.",
            overdue.map(t => t.id)
        ));
    }

    const blockedCfg = rule("blocked_tasks");
    const blocked = activeTasks.filter(t => getBlockerStats(tasks, t).active >= blockedCfg.limit);
    if (blockedCfg.enabled && blocked.length > 0) {
        items.push(makeItem(
            "blocked_tasks",
            "warning",
            "Blocked tasks",
            `${plural(blocked.length, "task")} ${blocked.length === 1 ? "is" : "are"} waiting on ${blockedCfg.limit === 1 ? "an" : `${blockedCfg.limit}`} unfinished blocker${blockedCfg.limit === 1 ? "" : "s"}.`,
            "Unblock or re-sequence the dependencies.",
            blocked.map(t => t.id)
        ));
    }

    const missingCfg = rule("missing_deadlines");
    const withoutDeadline = activeTasks.filter(t => !t.endDate);
    const missingShare = activeTasks.length > 0 ? withoutDeadline.length / activeTasks.length * 100 : 0;
    if (missingCfg.enabled && missingShare > missingCfg.limit) {
        items.push(makeItem(
            "missing_deadlines",
            "info",
            "Tasks without deadlines",
            `${plural(withoutDeadline.length, "active task")} ${withoutDeadline.length === 1 ? "has" : "have"} no end date (${Math.round(missingShare)}% of active).`,
            "Set deadlines so slippage is visible early.",
            withoutDeadline.map(t => t.id)
        ));
    }

    // Priority model has "high" but no "critical" tier — high counts as the top band.
    const highCfg = rule("high_priority_share");
    const highPriority = activeTasks.filter(t => t.priority === "high");
    const highShare = activeTasks.length > 0 ? highPriority.length / activeTasks.length * 100 : 0;
    if (highCfg.enabled && highShare > highCfg.limit) {
        items.push(makeItem(
            "high_priority_share",
            "warning",
            "High-priority overload",
            `${Math.round(highShare)}% of active tasks are high priority (${highCfg.limit}% threshold).`,
            "Re-triage priorities so the top band stays meaningful.",
            highPriority.map(t => t.id),
            [],
            // threshold expressed as a task count so charts share one axis
            { value: highPriority.length, threshold: Math.ceil(activeTasks.length * highCfg.limit / 100) }
        ));
    }

    const staleCfg = rule("stale_tasks");
    const staleCutoff = nowMs - staleCfg.limit * DAY_MS;
    const stale = activeTasks.filter(t => {
        // fall back to createdAt when a task was never touched after creation
        const lastActivity = getTime(t.updatedAt) || getTime(t.createdAt);
        return lastActivity > 0 && lastActivity < staleCutoff;
    });
    if (staleCfg.enabled && stale.length > 0) {
        items.push(makeItem(
            "stale_tasks",
            "info",
            "Low activity",
            `${plural(stale.length, "active task")} ${stale.length === 1 ? "has" : "have"} not been updated in ${staleCfg.limit}+ days.`,
            "Check whether these tasks are still relevant or need a nudge.",
            stale.map(t => t.id)
        ));
    }

    // ---- member-level checks ----

    const activeCountByMember = new Map<string, number>();
    activeTasks.forEach(t => {
        (t.assignedMembers ?? []).forEach(id => {
            activeCountByMember.set(id, (activeCountByMember.get(id) ?? 0) + 1);
        });
    });

    const overloadedCfg = rule("overloaded_members");
    const overloadedIds = members
        .filter(m => (activeCountByMember.get(m.uid) ?? 0) > overloadedCfg.limit)
        .map(m => m.uid);
    if (overloadedCfg.enabled && overloadedIds.length > 0) {
        // peak workload drives the gauge; member count stays in `count`
        const peakLoad = Math.max(...overloadedIds.map(id => activeCountByMember.get(id) ?? 0));
        items.push(makeItem(
            "overloaded_members",
            "warning",
            "Overloaded members",
            `${plural(overloadedIds.length, "member")} ${overloadedIds.length === 1 ? "has" : "have"} more than ${overloadedCfg.limit} active tasks.`,
            "Rebalance assignments or revisit estimates.",
            [],
            overloadedIds,
            { value: peakLoad, threshold: overloadedCfg.limit }
        ));
    }

    const idleCfg = rule("idle_members");
    const idleIds = members
        .filter(m => (activeCountByMember.get(m.uid) ?? 0) === 0)
        .map(m => m.uid);
    if (idleCfg.enabled && idleIds.length >= idleCfg.limit) {
        items.push(makeItem(
            "idle_members",
            "info",
            "Idle members",
            `${plural(idleIds.length, "member")} ${idleIds.length === 1 ? "has" : "have"} no active tasks.`,
            "Assign work or confirm they are on other commitments.",
            [],
            idleIds
        ));
    }

    // share denominator: member-only signals vs members, everything else vs tasks
    const taskTotal = (tasks ?? []).length;
    items.forEach(item => {
        item.shareTotal = item.taskIds.length === 0 ? members.length : taskTotal;
    });

    const bySeverity: Record<RiskSeverity, RiskItem[]> = { critical: [], warning: [], info: [] };
    items.forEach(item => bySeverity[item.severity].push(item));

    const penalty = items.reduce((sum, item) => sum + HEALTH_PENALTY[item.severity], 0);
    const healthScore = Math.max(0, Math.min(100, 100 - penalty));

    return {
        healthScore,
        generatedAt: nowMs,
        items,
        bySeverity,
        totalCount: items.length,
    };
};
