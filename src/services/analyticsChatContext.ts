import { DiagramConfig } from "../types/projectAnalytics";
import { AnalyticChatContext, AnalyticsChatDiagram, AnalyticsChatMember } from "../types/analyticChat";
import { Project } from "../types/project";
import { UserProfile } from "../types/user";
import { getDiagramPreferences } from "../localStorageServices/diagramPreferencesService";
import { normalizeDiagramFilters } from "../utils/projectAnalytics";

export interface BuildAnalyticsChatContextParams {
    project: Project;
    diagrams: DiagramConfig[];
    members: UserProfile[];
    userId: string;
}

const EMPTY_PREFS = { order: [] as string[], hiddenIds: [] as string[] };

// Builds the analytics chat context: ONLY diagram metadata (never raw tasks),
export const buildAnalyticsChatContext = ({
    project,
    diagrams,
    members,
    userId,
}: BuildAnalyticsChatContextParams): AnalyticChatContext => {
    const prefs = getDiagramPreferences(userId, project.id) ?? EMPTY_PREFS;
    const orderIndex = new Map(prefs.order.map((id, index) => [id, index]));
    const hiddenSet = new Set(prefs.hiddenIds);

    const contextDiagrams: AnalyticsChatDiagram[] = [...diagrams]
        .sort((a, b) =>
            (orderIndex.get(a.id) ?? Number.MAX_SAFE_INTEGER) -
            (orderIndex.get(b.id) ?? Number.MAX_SAFE_INTEGER) ||
            a.createdAt - b.createdAt
        )
        .map(d => ({
            id: d.id,
            name: d.name,
            chartType: d.chartType,
            metric: d.metric,
            filters: normalizeDiagramFilters(d.filters),
            defaultVisible: d.defaultVisible,
            order: orderIndex.get(d.id) ?? null,
            hidden: hiddenSet.has(d.id),
        }));

    const contextMembers: AnalyticsChatMember[] = members.map(m => ({
        id: m.uid,
        displayName: m.displayName || m.email || m.uid,
    }));

    return {
        project: {
            id: project.id,
            title: project.title,
            description: project.description,
        },
        diagrams: contextDiagrams,
        members: contextMembers,
    };
};
