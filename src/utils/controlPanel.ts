import { getTime } from "./dateFormat";
import { SortOption, Task, TaskFilters, TaskStatus, TaskPriority } from "../types/task";

export const getFilteredTasks = (tasks: Task[], status: TaskStatus, filters: TaskFilters): Task[] => {
    if (!tasks || tasks.length === 0) return [];

    const startTime = getTime(filters.start);
    const endTime = getTime(filters.end);
    const createdFromTime = getTime(filters.createdFrom);
    const createdToTime = getTime(filters.createdTo);
    const search = filters.searchTerm?.trim().toLowerCase();
    return tasks?.filter(task =>
        task.status === status &&
        (!filters.priority || (
            (task.priority && filters.priority.includes(task.priority))) ||
            (task.priority === 'none' && filters.noPriority)
        ) &&
        (filters.isInitialLoad || (
            ((task.assignedMembers?.length ?? 0) === 0 && filters.unassignedTasks) ||
            (filters.users?.some(u => task.assignedMembers?.includes(u.uid)))
        )) &&
        (!filters.types || (task.type && filters.types.includes(task.type))) &&
        (!filters.categories || (task.category && filters.categories.includes(task.category))) &&
        (startTime === 0 || (!!task.startDate && getTime(task.startDate) >= startTime)) &&
        (endTime === 0 || (!!task.endDate && getTime(task.endDate) <= endTime)) &&
        (createdFromTime === 0 || (!!task.createdAt && getTime(task.createdAt) >= createdFromTime)) &&
        (createdToTime === 0 || (!!task.createdAt && getTime(task.createdAt) <= createdToTime)) &&
        (!search || search.length === 0 || (
            task.title?.toLowerCase().includes(search) ||
            task.description?.toLowerCase().includes(search)
        ))
    ) || [];
};

type SortComparator = (a: Task, b: Task) => number;

const PRIORITY_WEIGHT: Record<TaskPriority, number> = {
    high: 3,
    medium: 2,
    low: 1, 
    none: 0,
};

const SORT_STRATEGIES: Record<Exclude<SortOption, 'none'>, SortComparator> = {
    "Start date dec": (a, b) => getTime(b.startDate) - getTime(a.startDate),
    "Start date inc": (a, b) => getTime(a.startDate) - getTime(b.startDate),
    "End date dec": (a, b) => getTime(b.endDate) - getTime(a.endDate),
    "End date inc": (a, b) => getTime(a.endDate) - getTime(b.endDate),
    "Create date dec": (a, b) => getTime(b.createdAt) - getTime(a.createdAt),
    "Create date inc": (a, b) => getTime(a.createdAt) - getTime(b.createdAt),
    "Update date dec": (a, b) => getTime(b.updatedAt) - getTime(a.updatedAt),
    "Update date inc": (a, b) => getTime(a.updatedAt) - getTime(b.updatedAt),
    "Priority dec": (a, b) => (PRIORITY_WEIGHT[b.priority || "none"]) - (PRIORITY_WEIGHT[a.priority || "none"]),
    "Priority inc": (a, b) => (PRIORITY_WEIGHT[a.priority || "none"]) - (PRIORITY_WEIGHT[b.priority || "none"]),
};

export const getSortedTasks = (tasks: Task[], sortValue: SortOption): Task[] => {
    if (!tasks || tasks.length === 0) return [];
    if (sortValue === "none") return tasks;
    const comparator = SORT_STRATEGIES[sortValue];
    if (!comparator) return tasks;
    return [...tasks].sort(comparator);
};