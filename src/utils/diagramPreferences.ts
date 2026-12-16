import { DiagramUserPreferences } from "../types/projectAnalytics";

// Personal layout preferences (diagram order + hidden diagrams) are stored
// per user per project: project_analytics_prefs:{userId}:{projectId}
const getKey = (userId: string, projectId: string): string =>
    `project_analytics_prefs:${userId || "anonymous"}:${projectId}`;

const isValidPreferences = (value: unknown): value is DiagramUserPreferences => {
    if (typeof value !== "object" || value === null) return false;
    const candidate = value as DiagramUserPreferences;
    return Array.isArray(candidate.order) && Array.isArray(candidate.hiddenIds);
};

export const getDiagramPreferences = (userId: string, projectId: string): DiagramUserPreferences | null => {
    try {
        const raw = localStorage.getItem(getKey(userId, projectId));
        if (!raw) return null;
        const parsed: unknown = JSON.parse(raw);
        return isValidPreferences(parsed) ? parsed : null;
    } catch {
        return null;
    }
};

export const saveDiagramPreferences = (userId: string, projectId: string, preferences: DiagramUserPreferences): void => {
    try {
        localStorage.setItem(getKey(userId, projectId), JSON.stringify(preferences));
    } catch {
        // storage unavailable (private mode / quota) — preferences are non-critical
    }
};

export const clearDiagramPreferences = (userId: string, projectId: string): void => {
    try {
        localStorage.removeItem(getKey(userId, projectId));
    } catch {
        // ignore
    }
};
