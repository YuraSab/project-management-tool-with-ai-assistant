import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createProject } from "../../services/projectService";
import { toast } from "../../utils/toaster";
import { Project } from "../../types/project";

export const useCreateProject = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (data: Omit<Project, 'id'>) => createProject(data),
        onSuccess: (newProject) => {
            toast.success('Project created!');
            queryClient.setQueryData(['project', newProject.id], newProject);
            return queryClient.invalidateQueries({ queryKey: ['projects'] });
        },
        onError: () => toast.error('Failed to create project!')
    });
};