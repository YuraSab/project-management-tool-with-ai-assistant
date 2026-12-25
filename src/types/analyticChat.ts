import { DiagramChartType, DiagramFilters, DiagramMetric } from "./projectAnalytics";

// ======== CONTEXT (built by services/analyticsChatContext.ts) ========

export interface AnalyticsChatDiagram {
    id: string;
    name: string;
    chartType: DiagramChartType;
    metric: DiagramMetric;
    filters: DiagramFilters;
    defaultVisible: boolean;
    /** Position in the user's personal diagram order; null when unordered. */
    order: number | null;
    /** Whether the user personally hid this diagram. */
    hidden: boolean;
}

export interface AnalyticsChatMember {
    id: string; // uid — referenced by filters.memberIds
    displayName: string;
}

export interface AnalyticChatContext {
    project: {
        id: string;
        title: string;
        description: string;
    };
    diagrams: AnalyticsChatDiagram[];
    members: AnalyticsChatMember[];
}

// ======== ACTION CONTRACT ========

export enum AnalyticChatActionType {
    CREATE_DIAGRAM = 'create_diagram',
    UPDATE_DIAGRAM = 'update_diagram',
    DELETE_DIAGRAM = 'delete_diagram',
    REORDER_DIAGRAMS = 'reorder_diagrams',
    TOGGLE_DIAGRAM_VISIBILITY = 'toggle_diagram_visibility',
}

export interface AnalyticCreateDiagramPayload {
    name: string;
    chartType: DiagramChartType;
    metric: DiagramMetric;
    filters?: DiagramFilters;
    defaultVisible?: boolean;
}

export interface AnalyticUpdateDiagramPayload {
    diagramId: string;
    name?: string;
    chartType?: DiagramChartType;
    metric?: DiagramMetric;
    /** Partial patch — merged over the existing diagram's filters. */
    filters?: Partial<DiagramFilters>;
    defaultVisible?: boolean;
}

export interface AnalyticDeleteDiagramPayload {
    diagramId: string;
}

export interface AnalyticReorderDiagramsPayload {
    diagramIds: string[];
}

export interface AnalyticToggleVisibilityPayload {
    diagramId: string;
    visible: boolean;
}

export type AnalyticChatAction =
    | { type: AnalyticChatActionType.CREATE_DIAGRAM; title: string; payload: AnalyticCreateDiagramPayload }
    | { type: AnalyticChatActionType.UPDATE_DIAGRAM; title: string; payload: AnalyticUpdateDiagramPayload }
    | { type: AnalyticChatActionType.DELETE_DIAGRAM; title: string; payload: AnalyticDeleteDiagramPayload }
    | { type: AnalyticChatActionType.REORDER_DIAGRAMS; title: string; payload: AnalyticReorderDiagramsPayload }
    | { type: AnalyticChatActionType.TOGGLE_DIAGRAM_VISIBILITY; title: string; payload: AnalyticToggleVisibilityPayload };

// ======== RESPONSE ENVELOPE ========

export interface AnalyticChatResponse {
    message: string;
    actions?: AnalyticChatAction[];
}
