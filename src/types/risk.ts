export type RiskSeverity = "critical" | "warning" | "info";

// per-rule override: enabled flag + numeric limit (unit depends on the rule)
export interface RiskRuleConfig {
    enabled: boolean;
    limit: number;
}

export type RiskThresholds = Record<RiskCategory, RiskRuleConfig>;

export type RiskCategory =
    | "unassigned_tasks"
    | "overdue_tasks"
    | "blocked_tasks"
    | "overloaded_members"
    | "high_priority_share"
    | "missing_deadlines"
    | "idle_members"
    | "stale_tasks";

export interface RiskItem {
    id: RiskCategory;
    severity: RiskSeverity;
    title: string;
    description: string;
    recommendation: string;
    // affected entity counts + ids for drill-down in later steps
    count: number;
    taskIds: string[];
    memberIds: string[];
    // optional same-unit gauge (value vs limit) for threshold-style charts
    value?: number;
    threshold?: number;
    // denominator for share-of-total displays: project tasks or project members
    shareTotal?: number;
}

export interface RiskReport {
    // 0-100, 100 = no risks
    healthScore: number;
    generatedAt: number;
    items: RiskItem[];
    bySeverity: Record<RiskSeverity, RiskItem[]>;
    totalCount: number;
}

// v1 risk filter prefs — persisted per user+project alongside thresholds
export interface RiskFilterPrefs {
    // severities hidden from the Risks view sections
    hiddenSeverities: RiskSeverity[];
    // when false, empty severity groups / zero-affected rows are hidden
    showEmptyMetrics: boolean;
}

export const DEFAULT_RISK_FILTERS: RiskFilterPrefs = {
    hiddenSeverities: [],
    showEmptyMetrics: true,
};
