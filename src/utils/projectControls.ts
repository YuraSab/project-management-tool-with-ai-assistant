import { ProjectControlState } from "../store/projectControlStore";
import { SORT_OPTIONS, TASK_CATEGORIES, TASK_PRIORITIES, TASK_ACTIVE_STATUSES, TASK_TYPES, SortOption, TaskCategory, TaskPriority, TaskStatus, TaskType } from "../types/task";
import { UserProfile } from "../types/user";

export type ProjectControlsData = Pick<ProjectControlState,
    "statusFilter" | "priorityFilter" | "typesFilter" | "categoriesFilter" |
    "usersFilter" | "searchTermFilter" |
    "startDateFilter" | "endDateFilter" | "createdFromFilter" | "createdToFilter" |
    "showNoPriorityTasks" | "showUnassignedTasks" | "showTaskCounter" | "showAIChat" | "showHotTasks" | "showDeclined" | "showAnalytics" |
    "removeBlockRelationsOnDone" |
    "sortValue" |
    "isInitialLoad"
>

export const INITIAL_PROJECT_CONTROLS: ProjectControlsData = {
    statusFilter: [...TASK_ACTIVE_STATUSES],
    priorityFilter: [...TASK_PRIORITIES],
    showNoPriorityTasks: true,
    usersFilter: [],
    startDateFilter: "",
    endDateFilter: "",
    createdFromFilter: "",
    createdToFilter: "",
    searchTermFilter: "",
    showUnassignedTasks: true,
    typesFilter: [...TASK_TYPES],
    categoriesFilter: [...TASK_CATEGORIES],
    sortValue: "none",
    showTaskCounter: true,
    showAIChat: true,
    showHotTasks: true,
    isInitialLoad: true,
    showDeclined: false,
    showAnalytics: false,
    removeBlockRelationsOnDone: false,
};

const STORAGE_KEY_PREFIX = "project_controls_";

export const getProjectControlsKey = (projectId: string): string =>
    `${STORAGE_KEY_PREFIX}${projectId}`;

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null;

const asBoolean = (value: unknown, fallback: boolean): boolean =>
    typeof value === "boolean" ? value : fallback;

const asString = (value: unknown, fallback: string): string =>
    typeof value === "string" ? value : fallback;

const asAllowedArray = <T extends string>(value: unknown, allowed: readonly T[], fallback: T[]): T[] => {
    if (!Array.isArray(value)) return [...fallback];
    const allowedSet = new Set<string>(allowed);
    return value.filter((item): item is T => typeof item === "string" && allowedSet.has(item));
};

const asUsersArray = (value: unknown): UserProfile[] =>
    Array.isArray(value)
        ? value.filter((item): item is UserProfile =>
            isRecord(item) && typeof item.uid === "string" && item.uid.trim().length > 0)
        : [];

const sanitizeProjectControls = (raw: unknown): ProjectControlsData => {
    const source = isRecord(raw) ? raw : {};
    const sortValue = asString(source.sortValue, INITIAL_PROJECT_CONTROLS.sortValue);
    return {
        statusFilter: asAllowedArray<TaskStatus>(source.statusFilter, TASK_ACTIVE_STATUSES, INITIAL_PROJECT_CONTROLS.statusFilter),
        priorityFilter: asAllowedArray<TaskPriority>(source.priorityFilter, TASK_PRIORITIES, INITIAL_PROJECT_CONTROLS.priorityFilter),
        showNoPriorityTasks: asBoolean(source.showNoPriorityTasks, INITIAL_PROJECT_CONTROLS.showNoPriorityTasks),
        usersFilter: asUsersArray(source.usersFilter),
        startDateFilter: asString(source.startDateFilter, INITIAL_PROJECT_CONTROLS.startDateFilter),
        endDateFilter: asString(source.endDateFilter, INITIAL_PROJECT_CONTROLS.endDateFilter),
        createdFromFilter: asString(source.createdFromFilter, INITIAL_PROJECT_CONTROLS.createdFromFilter),
        createdToFilter: asString(source.createdToFilter, INITIAL_PROJECT_CONTROLS.createdToFilter),
        searchTermFilter: asString(source.searchTermFilter, INITIAL_PROJECT_CONTROLS.searchTermFilter),
        showUnassignedTasks: asBoolean(source.showUnassignedTasks, INITIAL_PROJECT_CONTROLS.showUnassignedTasks),
        typesFilter: asAllowedArray<TaskType>(source.typesFilter, TASK_TYPES, INITIAL_PROJECT_CONTROLS.typesFilter),
        categoriesFilter: asAllowedArray<TaskCategory>(source.categoriesFilter, TASK_CATEGORIES, INITIAL_PROJECT_CONTROLS.categoriesFilter),
        sortValue: SORT_OPTIONS.includes(sortValue as SortOption) ? (sortValue as SortOption) : INITIAL_PROJECT_CONTROLS.sortValue,
        showTaskCounter: asBoolean(source.showTaskCounter, INITIAL_PROJECT_CONTROLS.showTaskCounter),
        showAIChat: asBoolean(source.showAIChat, INITIAL_PROJECT_CONTROLS.showAIChat),
        showHotTasks: asBoolean(source.showHotTasks, INITIAL_PROJECT_CONTROLS.showHotTasks),
        isInitialLoad: asBoolean(source.isInitialLoad, INITIAL_PROJECT_CONTROLS.isInitialLoad),
        showDeclined: asBoolean(source.showDeclined, INITIAL_PROJECT_CONTROLS.showDeclined),
        showAnalytics: asBoolean(source.showAnalytics, INITIAL_PROJECT_CONTROLS.showAnalytics),
        removeBlockRelationsOnDone: asBoolean(source.removeBlockRelationsOnDone, INITIAL_PROJECT_CONTROLS.removeBlockRelationsOnDone),
    };
};

export const saveProjectControls = (projectId: string, controls: ProjectControlsData): void => {
    try {
        localStorage.setItem(getProjectControlsKey(projectId), JSON.stringify(controls));
    } catch {
        // storage unavailable or quota exceeded - fail silently
    }
};

export const loadProjectControls = (projectId: string): ProjectControlsData => {
    let saved: unknown = null;
    try {
        const raw = localStorage.getItem(getProjectControlsKey(projectId));
        if (raw) saved = JSON.parse(raw);
    } catch {
        saved = null;
    }
    const merged = sanitizeProjectControls(saved);
    saveProjectControls(projectId, merged);
    return merged;
};

export const clearProjectControls = (projectId: string): void => {
    try {
        localStorage.removeItem(getProjectControlsKey(projectId));
    } catch {
        // storage unavailable - fail silently
    }
};

// ---- HOT TASKS SNAPSHOT ----
// Stored under a separate key so the snapshot never ends up inside the
// controls entry that the store subscription keeps re-writing.

export type HotTasksFiltersSnapshot = Omit<ProjectControlsData, "showTaskCounter" | "showAIChat" | "showHotTasks" | "removeBlockRelationsOnDone">;

const HOT_TASKS_SNAPSHOT_PREFIX = "project_hot_tasks_";

export const getHotTasksSnapshotKey = (projectId: string): string =>
    `${HOT_TASKS_SNAPSHOT_PREFIX}${projectId}`;

export const saveHotTasksSnapshot = (projectId: string, snapshot: HotTasksFiltersSnapshot): void => {
    try {
        localStorage.setItem(getHotTasksSnapshotKey(projectId), JSON.stringify(snapshot));
    } catch {
        // storage unavailable or quota exceeded - fail silently
    }
};

export const loadHotTasksSnapshot = (projectId: string): HotTasksFiltersSnapshot | null => {
    let raw: string | null = null;
    try {
        raw = localStorage.getItem(getHotTasksSnapshotKey(projectId));
    } catch {
        return null;
    }
    if (!raw) return null;
    try {
        const parsed: unknown = JSON.parse(raw);
        if (!isRecord(parsed)) return null;
        const sanitized = sanitizeProjectControls(parsed);
        const snapshot: HotTasksFiltersSnapshot = {
            statusFilter: sanitized.statusFilter,
            priorityFilter: sanitized.priorityFilter,
            showNoPriorityTasks: sanitized.showNoPriorityTasks,
            usersFilter: sanitized.usersFilter,
            startDateFilter: sanitized.startDateFilter,
            endDateFilter: sanitized.endDateFilter,
            createdFromFilter: sanitized.createdFromFilter,
            createdToFilter: sanitized.createdToFilter,
            searchTermFilter: sanitized.searchTermFilter,
            showUnassignedTasks: sanitized.showUnassignedTasks,
            typesFilter: sanitized.typesFilter,
            categoriesFilter: sanitized.categoriesFilter,
            sortValue: sanitized.sortValue,
            isInitialLoad: sanitized.isInitialLoad,
            showDeclined: sanitized.showDeclined,
            showAnalytics: sanitized.showAnalytics,
        };
        return snapshot;
    } catch {
        return null;
    }
};

export const clearHotTasksSnapshot = (projectId: string): void => {
    try {
        localStorage.removeItem(getHotTasksSnapshotKey(projectId));
    } catch {
        // storage unavailable - fail silently
    }
};
