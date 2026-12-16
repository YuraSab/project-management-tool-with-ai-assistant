import {
    TASK_CATEGORIES, TASK_PRIORITIES, TASK_STATUSES, TASK_TYPES,
    TaskCategory, TaskPriority, TaskStatus, TaskType,
} from "./task";

export type DiagramChartType = "bar" | "pie" | "donut" | "line";

export type DiagramMetric =
    | "status"
    | "member"
    | "category"
    | "type"
    | "priority"
    | "deadlines_overall"
    | "deadlines_by_member";

export interface DiagramFilters {
    deadlineFrom: string; // YYYY-MM-DD, filters by task.endDate
    deadlineTo: string;   // YYYY-MM-DD, filters by task.endDate
    createdFrom: string;  // YYYY-MM-DD, filters by task.createdAt
    createdTo: string;    // YYYY-MM-DD, filters by task.createdAt
    statuses: TaskStatus[];
    priorities: TaskPriority[];
    memberIds: string[];
    includeUnassigned: boolean;
    types: TaskType[];
    categories: TaskCategory[];
}

export interface DiagramConfig {
    id: string;
    name: string;
    chartType: DiagramChartType;
    metric: DiagramMetric;
    filters: DiagramFilters;
    defaultVisible: boolean;
    createdAt: number;
}

export interface DiagramUserPreferences {
    orderedIds: string[];
    hiddenIds: string[];
}

export interface ChartDataPoint {
    key: string;
    label: string;
    value: number;
    color?: string;
    onTime?: number;
    late?: number;
    overdue?: number;
    inProgress?: number;
}

export const EMPTY_DIAGRAM_FILTERS: DiagramFilters = {
    deadlineFrom: "",
    deadlineTo: "",
    createdFrom: "",
    createdTo: "",
    statuses: [],
    priorities: [],
    memberIds: [],
    includeUnassigned: false,
    types: [],
    categories: [],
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
