import { DEFAULT_RISK_FILTERS, RiskFilterPrefs, RiskSeverity } from "../types/risk";
import { readJson, removeKey, writeJson } from "./storage";

// Per-user per-project risk view filters — same pattern as riskThresholdsService:
// project_risk_filters:{userId|anonymous}:{projectId}
const getKey = (userId: string, projectId: string): string =>
    `project_risk_filters:${userId || "anonymous"}:${projectId}`;

const SEVERITIES: readonly RiskSeverity[] = ["critical", "warning", "info"];

// Saved prefs may be partial/corrupt — merge onto defaults so new fields resolve.
const mergeFilters = (raw: unknown): RiskFilterPrefs => {
    const merged: RiskFilterPrefs = { ...DEFAULT_RISK_FILTERS, hiddenSeverities: [] };
    if (typeof raw !== "object" || raw === null) return merged;
    const record = raw as Record<string, unknown>;
    if (Array.isArray(record.hiddenSeverities)) {
        merged.hiddenSeverities = record.hiddenSeverities.filter(
            (s): s is RiskSeverity => typeof s === "string" && (SEVERITIES as readonly string[]).includes(s)
        );
    }
    if (typeof record.showEmptyMetrics === "boolean") {
        merged.showEmptyMetrics = record.showEmptyMetrics;
    }
    return merged;
};

export const getRiskFilters = (userId: string, projectId: string): RiskFilterPrefs =>
    mergeFilters(readJson<unknown>(getKey(userId, projectId)));

export const saveRiskFilters = (userId: string, projectId: string, filters: RiskFilterPrefs): void => {
    writeJson(getKey(userId, projectId), filters);
};

export const clearRiskFilters = (userId: string, projectId: string): void => {
    removeKey(getKey(userId, projectId));
};
