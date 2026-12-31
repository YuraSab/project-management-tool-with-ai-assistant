import { RiskReport } from "../types/risk";
import { RiskChatContext, RiskChatMember, RiskChatRiskItem, RiskChatTask } from "../types/riskChat";
import { Project } from "../types/project";
import { Task } from "../types/task";
import { UserProfile } from "../types/user";
import { formatDateForInput } from "../utils/dateFormat";

export interface BuildRiskChatContextParams {
    project: Project;
    report: RiskReport;
    tasks: Task[];
    members: UserProfile[];
}

// Context for the risk assistant: the current risk snapshot + metadata of every
// flagged task (the only tasks a draft mutation may target).
export const buildRiskChatContext = ({
    project,
    report,
    tasks,
    members,
}: BuildRiskChatContextParams): RiskChatContext => {
    const flaggedIds = new Set(report.items.flatMap(item => item.taskIds));
    const tasksById = new Map(tasks.map(t => [t.id, t]));

    const contextRisks: RiskChatRiskItem[] = report.items.map(item => ({
        id: item.id,
        severity: item.severity,
        title: item.title,
        description: item.description,
        recommendation: item.recommendation,
        count: item.count,
    }));

    const contextTasks: RiskChatTask[] = [...flaggedIds]
        .map(id => tasksById.get(id))
        .filter((t): t is Task => !!t)
        .map(t => ({
            id: t.id,
            title: t.title,
            status: t.status,
            priority: t.priority,
            endDate: t.endDate ? formatDateForInput(t.endDate) : null,
            assigneeIds: t.assignedMembers ?? [],
        }));

    const contextMembers: RiskChatMember[] = members.map(m => ({
        id: m.uid,
        displayName: m.displayName || m.email || m.uid,
    }));

    return {
        project: {
            id: project.id,
            title: project.title,
            description: project.description,
        },
        risks: contextRisks,
        tasks: contextTasks,
        members: contextMembers,
    };
};
