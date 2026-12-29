import { Task } from "../types/task";

export interface BlockerStats {
    total: number,
    // blockers whose status is not 'done' (missing tasks count as active)
    active: number,
}

// Missing/undefined blockedBy is treated as [] for backwards compatibility.
export const getTaskBlockers = (task?: Task | null): string[] => task?.blockedBy ?? [];

// Edges follow "blocker -> blocked". Adding `blockerId` to `taskId.blockedBy`
// creates edge blockerId -> taskId, so a cycle appears iff taskId already
// transitively blocks blockerId. DFS over the blocks graph detects that.
export const wouldCreateBlockCycle = (tasks: Task[], taskId: string, blockerId: string): boolean => {
    if (taskId === blockerId) return true;
    const blocksMap = new Map<string, string[]>();
    tasks.forEach((t) => getTaskBlockers(t).forEach((blocker) => {
        const list = blocksMap.get(blocker);
        if (list) list.push(t.id);
        else blocksMap.set(blocker, [t.id]);
    }));
    const visited = new Set<string>([taskId]);
    const stack = [taskId];
    while (stack.length > 0) {
        const current = stack.pop()!;
        for (const next of blocksMap.get(current) ?? []) {
            if (next === blockerId) return true;
            if (!visited.has(next)) {
                visited.add(next);
                stack.push(next);
            }
        }
    }
    return false;
};

export const getBlockerStats = (tasks: Task[], task: Task): BlockerStats => {
    const blockers = getTaskBlockers(task);
    if (blockers.length === 0) return { total: 0, active: 0 };
    const tasksById = new Map(tasks.map((t) => [t.id, t]));
    const active = blockers.filter((id) => tasksById.get(id)?.status !== "done").length;
    return { total: blockers.length, active };
};
