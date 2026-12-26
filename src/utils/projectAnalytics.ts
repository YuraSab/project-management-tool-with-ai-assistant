import { getTime } from "./dateFormat";
import { isDateRangePreset, resolveEffectiveDateRange } from "./dateRangePreset";
import { ChartDataPoint, DiagramFilters, DiagramMetric } from "../types/projectAnalytics";
import { ALL_PRIORITIES, EMPTY_DIAGRAM_FILTERS } from "../constants/projectAnalytics";
import { TASK_CATEGORIES, TASK_STATUSES, TASK_TYPES, Task, TaskCategory, TaskPriority, TaskStatus, TaskType } from "../types/task";
import { UserProfile } from "../types/user";

const endOfDayTime = (date: string): number => {
    if (!date) return 0;
    const d = new Date(`${date}T00:00:00`);
    if (isNaN(d.getTime())) return 0;
    d.setHours(23, 59, 59, 999);
    return d.getTime();
};

const asArray = <T,>(value: unknown): T[] => (Array.isArray(value) ? value as T[] : []);

// Normalizes persisted diagram filters: fills defaults for fields missing in
// older documents, validates presets, and clears manual date bounds whenever
// a dynamic preset is active so stale frozen dates are never stored alongside
// (or mistaken for) the preset-driven range.
export const normalizeDiagramFilters = (raw: unknown): DiagramFilters => {
    const f = (typeof raw === "object" && raw !== null ? raw : {}) as Partial<DiagramFilters>;
    const deadlinePreset = isDateRangePreset(f.deadlinePreset) ? f.deadlinePreset : "custom";
    const createdPreset = isDateRangePreset(f.createdPreset) ? f.createdPreset : "custom";
    const deadlineActive = deadlinePreset !== "custom";
    const createdActive = createdPreset !== "custom";
    return {
        ...EMPTY_DIAGRAM_FILTERS,
        deadlineFrom: deadlineActive ? "" : f.deadlineFrom ?? "",
        deadlineTo: deadlineActive ? "" : f.deadlineTo ?? "",
        createdFrom: createdActive ? "" : f.createdFrom ?? "",
        createdTo: createdActive ? "" : f.createdTo ?? "",
        deadlinePreset,
        createdPreset,
        statuses: asArray<TaskStatus>(f.statuses),
        priorities: asArray<TaskPriority>(f.priorities),
        memberIds: asArray<string>(f.memberIds),
        includeUnassigned: f.includeUnassigned === true,
        types: asArray<TaskType>(f.types),
        categories: asArray<TaskCategory>(f.categories),
        includeNoType: f.includeNoType !== false,
        includeNoCategory: f.includeNoCategory !== false,
        includeNoPriority: f.includeNoPriority !== false,
        includeNoDeadline: f.includeNoDeadline !== false,
    };
};

export const getFilteredTasksForDiagram = (tasks: Task[], filters: DiagramFilters): Task[] => {
    if (!tasks || tasks.length === 0) return [];

    const deadlineRange = resolveEffectiveDateRange(filters.deadlinePreset, filters.deadlineFrom, filters.deadlineTo);
    const createdRange = resolveEffectiveDateRange(filters.createdPreset, filters.createdFrom, filters.createdTo);
    const deadlineFromTime = getTime(deadlineRange.from);
    const deadlineToTime = endOfDayTime(deadlineRange.to);
    const createdFromTime = getTime(createdRange.from);
    const createdToTime = endOfDayTime(createdRange.to);

    return tasks.filter(task => {
        const isUnassigned = (task.assignedMembers?.length ?? 0) === 0;
        const memberMatch = filters.memberIds.length === 0
            ? (isUnassigned ? filters.includeUnassigned : true)
            : ((isUnassigned && filters.includeUnassigned) ||
                filters.memberIds.some(id => task.assignedMembers?.includes(id)));
        const priority = task.priority || "none";
        const type = task.type || "none";
        const category = task.category || "none";
        // Tasks with unset/"none" values are governed solely by the includeNo*
        // flags (absent flags in older saved configs default to included).
        const priorityMatch = priority === "none"
            ? filters.includeNoPriority !== false
            : (filters.priorities.length === 0 || filters.priorities.includes(priority));
        const typeMatch = type === "none"
            ? filters.includeNoType !== false
            : (filters.types.length === 0 || filters.types.includes(type));
        const categoryMatch = category === "none"
            ? filters.includeNoCategory !== false
            : (filters.categories.length === 0 || filters.categories.includes(category));
        const deadlineMatch = !!task.endDate || filters.includeNoDeadline !== false;
        return (
        (filters.statuses.length === 0 || filters.statuses.includes(task.status)) &&
        priorityMatch &&
        typeMatch &&
        categoryMatch &&
        deadlineMatch &&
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

// Semantic chart colors aligned with the Kanban status/priority badges
// (src/ui/statusText/StatusText.module.css) so diagrams read consistently
// with the board. Hexes are deepened slightly where the badge colors
// (#facc15 yellow, rgba red/gray) would be too pale for chart fills.
export const STATUS_CHART_COLORS: Record<TaskStatus, string> = {
    todo: "#3b82f6",
    in_progress: "#f59e0b",
    done: "#10b981",
    declined: "#64748b",
};

export const PRIORITY_CHART_COLORS: Record<TaskPriority, string> = {
    low: "#10b981",
    medium: "#eab308",
    high: "#ef4444",
    none: "#94a3b8",
};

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
    declined: number;
    noDeadline: number;
}

const emptyDeadlineCounts = (): DeadlineCounts => ({ onTime: 0, late: 0, overdue: 0, inProgress: 0, declined: 0, noDeadline: 0 });

const endOfDayMs = (date: Task["endDate"]): number => {
    const d = new Date(getTime(date));
    d.setHours(23, 59, 59, 999);
    return d.getTime();
};

const countDeadlines = (tasks: Task[], nowMs: number): DeadlineCounts => {
    const counts = emptyDeadlineCounts();
    tasks.forEach(task => {
        if (!task.endDate) {
            counts.noDeadline += 1;
            return;
        }
        const deadlineEnd = endOfDayMs(task.endDate);
        if (task.status === "declined") {
            counts.declined += 1;
        } else if (task.status === "done") {
            if (!task.updatedAt || getTime(task.updatedAt) <= deadlineEnd) counts.onTime += 1;
            else counts.late += 1;
        } else {
            if (deadlineEnd < nowMs) counts.overdue += 1;
            else counts.inProgress += 1;
        }
    });
    return counts;
};

// Deadline status colors used for chart points and legend dots.
export const DEADLINE_COLORS = {
    onTime: "#10b981",
    late: "#f59e0b",
    overdue: "#ef4444",
    inProgress: "#3b82f6",
    declined: "#64748b",
    noDeadline: "#94a3b8",
} as const;

const aggregateByField = <K extends string>(
    tasks: Task[],
    pick: (task: Task) => K,
    labelOf: (key: K) => string,
    allowed: readonly K[],
    colorOf?: (key: K) => string | undefined
): ChartDataPoint[] => {
    const counts = new Map<K, number>();
    allowed.forEach(key => counts.set(key, 0));
    tasks.forEach(task => {
        const key = pick(task);
        counts.set(key, (counts.get(key) ?? 0) + 1);
    });
    return allowed
        .filter(key => (counts.get(key) ?? 0) > 0)
        .map((key, i) => ({
            key,
            label: labelOf(key),
            value: counts.get(key) ?? 0,
            color: colorOf?.(key) ?? colorFor(i),
        }));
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
            return aggregateByField(tasks, t => t.status, key => STATUS_LABELS[key], TASK_STATUSES, key => STATUS_CHART_COLORS[key]);
        case "priority":
            return aggregateByField(tasks, t => t.priority || "none", key => PRIORITY_LABELS[key], ALL_PRIORITIES, key => PRIORITY_CHART_COLORS[key]);
        case "type":
            return aggregateByField(tasks, t => t.type || "none", capitalizeLabel, TASK_TYPES);
        case "category":
            return aggregateByField(tasks, t => t.category || "none", capitalizeLabel, TASK_CATEGORIES);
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
                { key: "on_time", label: "On Time", value: counts.onTime, color: DEADLINE_COLORS.onTime, onTime: counts.onTime, late: 0, overdue: 0, inProgress: 0, declined: 0, noDeadline: 0 },
                { key: "completed_late", label: "Late", value: counts.late, color: DEADLINE_COLORS.late, onTime: 0, late: counts.late, overdue: 0, inProgress: 0, declined: 0, noDeadline: 0 },
                { key: "overdue", label: "Overdue", value: counts.overdue, color: DEADLINE_COLORS.overdue, onTime: 0, late: 0, overdue: counts.overdue, inProgress: 0, declined: 0, noDeadline: 0 },
                { key: "in_progress", label: "Within Deadline", value: counts.inProgress, color: DEADLINE_COLORS.inProgress, onTime: 0, late: 0, overdue: 0, inProgress: counts.inProgress, declined: 0, noDeadline: 0 },
                { key: "declined", label: "Declined", value: counts.declined, color: DEADLINE_COLORS.declined, onTime: 0, late: 0, overdue: 0, inProgress: 0, declined: counts.declined, noDeadline: 0 },
                { key: "no_deadline", label: "No deadline", value: counts.noDeadline, color: DEADLINE_COLORS.noDeadline, onTime: 0, late: 0, overdue: 0, inProgress: 0, declined: 0, noDeadline: counts.noDeadline },
            ].filter(p => p.value > 0);
        }
    }
};
