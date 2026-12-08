import { useQuery } from "@tanstack/react-query";
import { getTask } from "../../services/taskService";

export const useTask = (taskId: string, options?: { enabled?: boolean }) => {
    return useQuery({
        queryKey: ["task", taskId],
        queryFn: () => getTask(taskId),
        enabled: !!taskId && (options?.enabled ?? true)
    });
};