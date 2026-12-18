import { DiagramUserPreferences } from "../types/projectAnalytics";
import { readJson, removeKey, writeJson } from "./storage";

// Personal diagram layout preferences (order + hidden diagrams) are stored
// per user per project: project_analytics_prefs:{userId|anonymous}:{projectId}
const getKey = (userId: string, projectId: string): string =>
    `project_analytics_prefs:${userId || "anonymous"}:${projectId}`;

const isValidPreferences = (value: unknown): value is DiagramUserPreferences => {
    if (typeof value !== "object" || value === null) return false;
    const candidate = value as DiagramUserPreferences;
    return Array.isArray(candidate.order) && Array.isArray(candidate.hiddenIds);
};

export const getDiagramPreferences = (userId: string, projectId: string): DiagramUserPreferences | null => {
    const parsed = readJson<unknown>(getKey(userId, projectId));
    return isValidPreferences(parsed) ? parsed : null;
};

export const saveDiagramPreferences = (userId: string, projectId: string, preferences: DiagramUserPreferences): void => {
    writeJson(getKey(userId, projectId), preferences);
};

export const clearDiagramPreferences = (userId: string, projectId: string): void => {
    removeKey(getKey(userId, projectId));
};
