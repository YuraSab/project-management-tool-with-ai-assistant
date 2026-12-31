import { RiskCategory, RiskRuleConfig, RiskThresholds } from "../types/risk";
import { DEFAULT_RISK_THRESHOLDS } from "../utils/riskAnalyzer";
import { readJson, removeKey, writeJson } from "./storage";

// Per-user per-project risk rule overrides, same pattern as diagram prefs:
// project_risk_thresholds:{userId|anonymous}:{projectId}
const getKey = (userId: string, projectId: string): string =>
    `project_risk_thresholds:${userId || "anonymous"}:${projectId}`;

const isValidLimit = (value: unknown): value is number =>
    typeof value === "number" && Number.isFinite(value) && value >= 0;

// Saved configs may be partial — merge onto defaults so new rules always resolve
const mergeThresholds = (raw: unknown): RiskThresholds => {
    const merged: RiskThresholds = { ...DEFAULT_RISK_THRESHOLDS };
    if (typeof raw !== "object" || raw === null) return merged;
    const record = raw as Record<string, unknown>;
    (Object.keys(merged) as RiskCategory[]).forEach(category => {
        const entry = record[category];
        if (typeof entry !== "object" || entry === null) return;
        const { enabled, limit } = entry as Partial<RiskRuleConfig>;
        merged[category] = {
            enabled: typeof enabled === "boolean" ? enabled : merged[category].enabled,
            limit: isValidLimit(limit) ? limit : merged[category].limit,
        };
    });
    return merged;
};

export const getRiskThresholds = (userId: string, projectId: string): RiskThresholds =>
    mergeThresholds(readJson<unknown>(getKey(userId, projectId)));

export const saveRiskThresholds = (userId: string, projectId: string, thresholds: RiskThresholds): void => {
    writeJson(getKey(userId, projectId), thresholds);
};

export const clearRiskThresholds = (userId: string, projectId: string): void => {
    removeKey(getKey(userId, projectId));
};
