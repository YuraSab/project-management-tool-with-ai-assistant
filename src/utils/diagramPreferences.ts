import { DiagramUserPreferences } from "../types/projectAnalytics";

const getKey = (userId: string, projectId: string): string =>
    `diagramPreferences:${userId || "anonymous"}:${projectId}`;

const isValidPreferences = (value: unknown): value is DiagramUserPreferences => {
    if (typeof value !== "object" || value === null) return false;
    const candidate = value as DiagramUserPreferences;
    return Array.isArray(candidate.orderedIds) && Array.isArray(candidate.hiddenIds);
};

export const loadDiagramPreferences = (userId: string, projectId: string): DiagramUserPreferences | null => {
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
