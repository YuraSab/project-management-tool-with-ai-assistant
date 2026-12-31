import { TaskCategory, TaskPriority, TaskStatus, TaskType } from "./task";

export type DiagramChartType = "bar" | "pie" | "donut" | "line";

export type DiagramMetric =
    | "status"
    | "member"
    | "category"
    | "type"
    | "priority"
    | "deadlines_overall";

export type DateRangePreset = "custom" | "today" | "this_week" | "this_month";

export interface DiagramFilters {
    deadlineFrom: string; // YYYY-MM-DD, filters by task.endDate
    deadlineTo: string;   // YYYY-MM-DD, filters by task.endDate
    createdFrom: string;  // YYYY-MM-DD, filters by task.createdAt
    createdTo: string;    // YYYY-MM-DD, filters by task.createdAt
    // Optional for backward compatibility with older saved configs;
    // missing values are treated as "custom" (manual dates only).
    deadlinePreset?: DateRangePreset;
    createdPreset?: DateRangePreset;
    statuses: TaskStatus[];
    priorities: TaskPriority[];
    memberIds: string[];
    includeUnassigned: boolean;
    types: TaskType[];
    categories: TaskCategory[];
    // Include tasks whose type/category/priority is unset or "none".
    // Missing flags in older saved configs are treated as `true`.
    includeNoType: boolean;
    includeNoCategory: boolean;
    includeNoPriority: boolean;
    includeNoDeadline: boolean;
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
    order: string[];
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
    declined?: number;
    noDeadline?: number;
}

// Route-derived analytics sub-view: /projects/:id/analytic vs /projects/:id/risks
export type AnalyticsView = "charts" | "risks";
