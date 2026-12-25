import { TASK_CATEGORIES, TASK_PRIORITIES, TASK_STATUSES, TASK_TYPES, TaskPriority } from "../types/task";
import { DiagramChartType, DiagramConfig, DiagramFilters, DiagramMetric } from "../types/projectAnalytics";

export const DIAGRAM_CHART_TYPES: readonly DiagramChartType[] = ["bar", "pie", "donut", "line"];

export const DATE_RANGE_PRESETS = ["custom", "today", "this_week", "this_month"] as const;

export const DIAGRAM_METRICS: readonly DiagramMetric[] = [
    "status", "member", "category", "type", "priority", "deadlines_overall",
];

export const METRIC_LABELS: Record<DiagramMetric, string> = {
    status: "Status",
    member: "Member",
    category: "Category",
    type: "Type",
    priority: "Priority",
    deadlines_overall: "Deadlines",
};

// TASK_PRIORITIES omits "none" — filters and charts treat it as a full option.
export const ALL_PRIORITIES: TaskPriority[] = [...TASK_PRIORITIES, "none"];

export const EMPTY_DIAGRAM_FILTERS: DiagramFilters = {
    deadlineFrom: "",
    deadlineTo: "",
    createdFrom: "",
    createdTo: "",
    deadlinePreset: "custom",
    createdPreset: "custom",
    statuses: [],
    priorities: [],
    memberIds: [],
    includeUnassigned: false,
    types: [],
    categories: [],
    includeNoType: true,
    includeNoCategory: true,
    includeNoPriority: true,
    includeNoDeadline: true,
};

export const DEFAULT_DIAGRAM_FILTERS: DiagramFilters = {
    ...EMPTY_DIAGRAM_FILTERS,
    includeUnassigned: true,
    statuses: [...TASK_STATUSES],
    priorities: [...TASK_PRIORITIES, "none"],
    types: [...TASK_TYPES],
    categories: [...TASK_CATEGORIES],
};

export const createDiagramId = (): string =>
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `diagram-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

const seed = (
    name: string,
    chartType: DiagramChartType,
    metric: DiagramMetric,
    createdAt: number
): DiagramConfig => ({
    id: createDiagramId(),
    name,
    chartType,
    metric,
    filters: { ...DEFAULT_DIAGRAM_FILTERS, memberIds: [] },
    defaultVisible: true,
    createdAt,
});

export const createDefaultDiagrams = (): DiagramConfig[] => {
    const base = Date.now();
    return [
        seed("Tasks by Status", "bar", "status", base),
        seed("Tasks per Member", "bar", "member", base + 1),
        seed("Tasks by Role/Category", "pie", "category", base + 2),
        seed("Deadlines Performance", "bar", "deadlines_overall", base + 3),
    ];
};
