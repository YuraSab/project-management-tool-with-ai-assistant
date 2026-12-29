import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Task, TaskStatus } from "../../types/task";
import { toast } from "../../utils/toaster";
import { updateTask, removeTaskAsBlocker } from "../../services/taskService";
import { loadProjectControls } from "../../utils/projectControls";

interface MutationContext {
    previousTasks?: Task[];
}

// When the project setting is on, finishing a blocker also drops it from
// other tasks' blockedBy; otherwise the relation stays for history.
const shouldClearBlockers = (projectId: string, status?: TaskStatus) =>
    status === "done" && loadProjectControls(projectId).removeBlockRelationsOnDone;

export const useUpdateTask = (projectId: string, userId: string) => {
    const queryClient = useQueryClient();
    const queryKey = ["tasks", projectId, userId];
    return useMutation<void, Error, Partial<Task> & { id: string }, MutationContext>({
        mutationFn: async (updatedTask) => {
            await updateTask(updatedTask);
            if (shouldClearBlockers(projectId, updatedTask.status)) {
                try {
                    await removeTaskAsBlocker(updatedTask.id);
                } catch (error) {
                    console.error("Failed to remove blocker relations:", error);
                }
            }
        },
        onMutate: async (updatedTask) => {
            // 1. Cancel ongoing task fetches, so they don't overwrite our optimistic state.
            await queryClient.cancelQueries({ queryKey });
            // 2. Save the previous state of the tasks (in case the server returns an error)
            const previousTasks = queryClient.getQueryData<Task[]>(queryKey);
            // 3. INSTANTLY update the local React Query cache
            const clearBlockers = shouldClearBlockers(projectId, updatedTask.status);
            queryClient.setQueryData<Task[]>(queryKey, (oldTasks) => {
                if (!oldTasks) return [];
                return oldTasks.map((task) => {
                    if (task.id === updatedTask.id)
                        return { ...task, ...updatedTask } as Task;
                    if (clearBlockers && task.blockedBy?.includes(updatedTask.id))
                        return { ...task, blockedBy: task.blockedBy.filter((id) => id !== updatedTask.id) };
                    return task;
                });
            });
            // Save the context with previous tasks in case of a rollback
            return { previousTasks };
        },
        onError: (_err, _updatedTask, context) => {
            if (context?.previousTasks)
                queryClient.setQueryData(queryKey, context.previousTasks);
            toast.error('Failed to update task');
        },
        // ⚡️ Once everything is complete (successfully or not) — silently synchronize data with the database
        onSuccess: () => toast.success('Task updated!'),
        onSettled: () => queryClient.invalidateQueries({ queryKey })
    });
};
