import { getTime } from "./dateFormat";
import { ChartDataPoint, DiagramFilters, DiagramMetric } from "../types/projectAnalytics";
import { TASK_CATEGORIES, TASK_PRIORITIES, TASK_STATUSES, TASK_TYPES, Task, TaskPriority, TaskStatus } from "../types/task";
import { UserProfile } from "../types/user";

const endOfDayTime = (date: string): number => {
    if (!date) return 0;
    const d = new Date(`${date}T00:00:00`);
    if (isNaN(d.getTime())) return 0;
    d.setHours(23, 59, 59, 999);
    return d.getTime();
};

export const getFilteredTasksForDiagram = (tasks: Task[], filters: DiagramFilters): Task[] => {
    if (!tasks || tasks.length === 0) return [];

    const deadlineFromTime = getTime(filters.deadlineFrom);
    const deadlineToTime = endOfDayTime(filters.deadlineTo);
    const createdFromTime = getTime(filters.createdFrom);
    const createdToTime = endOfDayTime(filters.createdTo);

    return tasks.filter(task => {
        const isUnassigned = (task.assignedMembers?.length ?? 0) === 0;
        const memberMatch = filters.memberIds.length === 0
            ? (isUnassigned ? filters.includeUnassigned : true)
            : ((isUnassigned && filters.includeUnassigned) ||
                filters.memberIds.some(id => task.assignedMembers?.includes(id)));
        return (
        (filters.statuses.length === 0 || filters.statuses.includes(task.status)) &&
        (filters.priorities.length === 0 || filters.priorities.includes(task.priority ?? "none")) &&
        (filters.types.length === 0 || filters.types.includes(task.type ?? "none")) &&
        (filters.categories.length === 0 || filters.categories.includes(task.category ?? "none")) &&
        memberMatch &&
        (deadlineFromTime === 0 || (!!task.endDate && getTime(task.endDate) >= deadlineFromTime)) &&
        (deadlineToTime === 0 || (!!task.endDate && getTime(task.endDate) <= deadlineToTime)) &&
        (createdFromTime === 0 || (!!task.createdAt && getTime(task.createdAt) >= createdFromTime)) &&
        (createdToTime === 0 || (!!task.createdAt && getTime(task.createdAt) <= createdToTime))
        );
    }) || [];
};

const CHART_COLORS = [
    "#6366f1", "#22c55e", "#f59e0b", "#ef4444", "#0ea5e9",
    "#a855f7", "#14b8a6", "#f97316", "#64748b", "#ec4899",
];

const colorFor = (index: number): string => CHART_COLORS[index % CHART_COLORS.length];

export const STATUS_LABELS: Record<TaskStatus, string> = {
    todo: "To Do",
    in_progress: "In Progress",
    done: "Done",
    declined: "Declined",
};

export const PRIORITY_LABELS: Record<TaskPriority, string> = {
    high: "High",
    medium: "Medium",
    low: "Low",
    none: "No Priority",
};

export const capitalizeLabel = (value: string): string =>
    value === "none" ? "None" : value.charAt(0).toUpperCase() + value.slice(1);

interface DeadlineCounts {
    onTime: number;
    late: number;
    overdue: number;
    inProgress: number;
}

const emptyDeadlineCounts = (): DeadlineCounts => ({ onTime: 0, late: 0, overdue: 0, inProgress: 0 });

const endOfDayMs = (date: Task["endDate"]): number => {
    const d = new Date(getTime(date));
    d.setHours(23, 59, 59, 999);
    return d.getTime();
};

const countDeadlines = (tasks: Task[], nowMs: number): DeadlineCounts => {
    const counts = emptyDeadlineCounts();
    tasks.forEach(task => {
        if (!task.endDate) return;
        const deadlineEnd = endOfDayMs(task.endDate);
        if (task.status === "done") {
            if (!task.updatedAt || getTime(task.updatedAt) <= deadlineEnd) counts.onTime += 1;
            else counts.late += 1;
        } else if (task.status !== "declined") {
            if (deadlineEnd < nowMs) counts.overdue += 1;
            else counts.inProgress += 1;
        }
    });
    return counts;
};

const toChartPoint = (key: string, label: string, index: number, counts?: DeadlineCounts): ChartDataPoint => ({
    key,
    label,
    value: counts ? counts.onTime + counts.late + counts.overdue + counts.inProgress : 0,
    color: colorFor(index),
    ...(counts ?? {}),
});

const aggregateByField = <K extends string>(
    tasks: Task[],
    pick: (task: Task) => K,
    labelOf: (key: K) => string,
    allowed: readonly K[]
): ChartDataPoint[] => {
    const counts = new Map<K, number>();
    allowed.forEach(key => counts.set(key, 0));
    tasks.forEach(task => {
        const key = pick(task);
        counts.set(key, (counts.get(key) ?? 0) + 1);
    });
    return allowed
        .filter(key => (counts.get(key) ?? 0) > 0)
        .map((key, i) => ({ key, label: labelOf(key), value: counts.get(key) ?? 0, color: colorFor(i) }));
};

const aggregateByMember = (tasks: Task[], members: UserProfile[]): { key: string; label: string; tasks: Task[] }[] => {
    const groups: { key: string; label: string; tasks: Task[] }[] = members.map(m => ({
        key: m.uid,
        label: m.displayName || m.email || m.uid,
        tasks: [],
    }));
    const unassigned: { key: string; label: string; tasks: Task[] } = { key: "unassigned", label: "Unassigned", tasks: [] };
    const byUid = new Map(groups.map(g => [g.key, g]));

    tasks.forEach(task => {
        const assigned = task.assignedMembers ?? [];
        if (assigned.length === 0) {
            unassigned.tasks.push(task);
            return;
        }
        assigned.forEach(id => {
            const group = byUid.get(id);
            if (group) group.tasks.push(task);
        });
    });

    const result = groups.filter(g => g.tasks.length > 0);
    if (unassigned.tasks.length > 0) result.push(unassigned);
    return result;
};

export const aggregateDiagramData = (
    tasks: Task[],
    members: UserProfile[],
    metric: DiagramMetric,
    now: Date = new Date()
): ChartDataPoint[] => {
    if (!tasks || tasks.length === 0) return [];
    const nowMs = now.getTime();

    switch (metric) {
        case "status":
            return aggregateByField(tasks, t => t.status, key => STATUS_LABELS[key], TASK_STATUSES);
        case "priority":
            return aggregateByField(tasks, t => t.priority ?? "none", key => PRIORITY_LABELS[key], TASK_PRIORITIES);
        case "type":
            return aggregateByField(tasks, t => t.type ?? "none", capitalizeLabel, TASK_TYPES);
        case "category":
            return aggregateByField(tasks, t => t.category ?? "none", capitalizeLabel, TASK_CATEGORIES);
        case "member":
            return aggregateByMember(tasks, members).map((g, i) => ({
                key: g.key,
                label: g.label,
                value: g.tasks.length,
                color: colorFor(i),
            }));
        case "deadlines_overall": {
            const counts = countDeadlines(tasks, nowMs);
            return [
                { key: "on_time", label: "On Time", value: counts.onTime, color: colorFor(0), onTime: counts.onTime, late: 0, overdue: 0, inProgress: 0 },
                { key: "completed_late", label: "Completed Late", value: counts.late, color: colorFor(1), onTime: 0, late: counts.late, overdue: 0, inProgress: 0 },
                { key: "overdue", label: "Overdue", value: counts.overdue, color: colorFor(2), onTime: 0, late: 0, overdue: counts.overdue, inProgress: 0 },
                { key: "in_progress", label: "In Progress (Within Deadline)", value: counts.inProgress, color: colorFor(3), onTime: 0, late: 0, overdue: 0, inProgress: counts.inProgress },
            ].filter(p => p.value > 0);
        }
        case "deadlines_by_member":
            return aggregateByMember(tasks, members).map((g, i) => {
                const counts = countDeadlines(g.tasks, nowMs);
                return toChartPoint(g.key, g.label, i, counts);
            });
    }
};
