import type { Timestamp } from "firebase/firestore";

export enum ProjectStatus {
    Planned = "planned",
    InProgress = "in_progress",
    Completed = "completed",
    Declined = "declined",
}

export const ProjectStatuses: ProjectStatus[] = [ProjectStatus.Planned, ProjectStatus.InProgress, ProjectStatus.Completed, ProjectStatus.Declined];

export interface Project {
    id: string,
    title: string,
    description: string,
    assignedMembers: string[],
    status: ProjectStatus,
    startDate: Timestamp | Date | null,
    endDate: Timestamp | Date | null,
}