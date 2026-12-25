import { useCallback } from "react";
import type { Dispatch, SetStateAction } from "react";
import { DiagramConfig, DiagramUserPreferences } from "../../types/projectAnalytics";
import { ANALYTIC_NEW_DIAGRAM_REF, AnalyticActionExecutionContext, AnalyticChatAction, AnalyticChatActionType } from "../../types/analyticChat";
import { createProjectDiagram, updateProjectDiagram, deleteProjectDiagram } from "../../services/diagramService";
import { createDiagramId, DEFAULT_DIAGRAM_FILTERS } from "../../constants/projectAnalytics";
import { normalizeDiagramFilters } from "../../utils/projectAnalytics";

interface UseAnalyticDiagramExecutorParams {
    projectId: string;
    diagrams: DiagramConfig[];
    /** Current effective display order (prefs.order applied) for reorder merges. */
    orderedDiagramIds: string[];
    setDiagrams: Dispatch<SetStateAction<DiagramConfig[] | null>>;
    setPrefs: Dispatch<SetStateAction<DiagramUserPreferences>>;
}

// Deep-copies the array fields so diagrams never share DEFAULT_DIAGRAM_FILTERS refs.
const createDefaultFilters = (): DiagramConfig["filters"] => ({
    ...DEFAULT_DIAGRAM_FILTERS,
    statuses: [...DEFAULT_DIAGRAM_FILTERS.statuses],
    priorities: [...DEFAULT_DIAGRAM_FILTERS.priorities],
    types: [...DEFAULT_DIAGRAM_FILTERS.types],
    categories: [...DEFAULT_DIAGRAM_FILTERS.categories],
    memberIds: [...DEFAULT_DIAGRAM_FILTERS.memberIds],
});

// Resolves the "__new__" sentinel to the first diagram created earlier in the
// same apply batch; throws when the batch created nothing to reference.
const resolveDiagramRef = (id: string, createdIds: string[]): string => {
    if (id !== ANALYTIC_NEW_DIAGRAM_REF) return id;
    const created = createdIds[0];
    if (!created) throw new Error("Referenced diagram was not created in this batch");
    return created;
};

// Executes one validated AnalyticChatAction against Firestore diagrams and/or
// the localStorage-backed layout preferences, then syncs React state so the
// Diagrams page refreshes immediately. Returns the id of a created diagram so
// later actions in the same batch can reference it. Errors propagate upward.
export const useAnalyticDiagramExecutor = ({
    projectId,
    diagrams,
    orderedDiagramIds,
    setDiagrams,
    setPrefs,
}: UseAnalyticDiagramExecutorParams) => {
    return useCallback(async (
        action: AnalyticChatAction,
        ctx?: AnalyticActionExecutionContext
    ): Promise<string | void> => {
        const createdIds = ctx?.createdIds ?? [];
        switch (action.type) {
            case AnalyticChatActionType.CREATE_DIAGRAM: {
                const payload = action.payload;
                const diagram: DiagramConfig = {
                    id: createDiagramId(),
                    name: payload.name,
                    chartType: payload.chartType,
                    metric: payload.metric,
                    filters: payload.filters ?? createDefaultFilters(),
                    defaultVisible: payload.defaultVisible ?? true,
                    createdAt: Date.now(),
                };
                await createProjectDiagram(projectId, diagram);
                setDiagrams(prev => prev ? [...prev, diagram] : [diagram]);
                return diagram.id;
            }
            case AnalyticChatActionType.UPDATE_DIAGRAM: {
                const payload = action.payload;
                const diagramId = resolveDiagramRef(payload.diagramId, createdIds);
                const existing = diagrams.find(d => d.id === diagramId);
                if (!existing) throw new Error(`Diagram "${payload.diagramId}" not found`);

                const updated: DiagramConfig = {
                    ...existing,
                    name: payload.name ?? existing.name,
                    chartType: payload.chartType ?? existing.chartType,
                    metric: payload.metric ?? existing.metric,
                    defaultVisible: payload.defaultVisible ?? existing.defaultVisible,
                    // normalizeDiagramFilters strips stale from/to dates when the
                    // merged result carries a non-custom preset.
                    filters: payload.filters
                        ? normalizeDiagramFilters({ ...existing.filters, ...payload.filters })
                        : existing.filters,
                };
                await updateProjectDiagram(projectId, updated);
                setDiagrams(prev => prev?.map(d => d.id === updated.id ? updated : d) ?? null);
                break;
            }
            case AnalyticChatActionType.DELETE_DIAGRAM: {
                const id = resolveDiagramRef(action.payload.diagramId, createdIds);
                await deleteProjectDiagram(projectId, id);
                setDiagrams(prev => prev?.filter(d => d.id !== id) ?? null);
                setPrefs(prev => ({
                    ...prev,
                    order: prev.order.filter(oid => oid !== id),
                    hiddenIds: prev.hiddenIds.filter(hid => hid !== id),
                }));
                break;
            }
            case AnalyticChatActionType.REORDER_DIAGRAMS: {
                // Each "__new__" slot expands to every diagram created earlier
                // in this batch; duplicates collapse to the first occurrence.
                const requested = [...new Set(
                    action.payload.diagramIds.flatMap(id =>
                        id === ANALYTIC_NEW_DIAGRAM_REF ? createdIds : [id]
                    )
                )];
                // `diagrams` may be stale mid-batch — batch-created ids count as known.
                const knownIds = new Set([...diagrams.map(d => d.id), ...createdIds]);
                // Partial lists keep every remaining diagram in its previous order;
                // batch-created diagrams not explicitly positioned stay last.
                const mergedOrder = [
                    ...requested.filter(id => knownIds.has(id)),
                    ...orderedDiagramIds.filter(id => !requested.includes(id)),
                    ...createdIds.filter(id => !requested.includes(id) && !orderedDiagramIds.includes(id)),
                ];
                setPrefs(prev => ({ ...prev, order: mergedOrder }));
                break;
            }
            case AnalyticChatActionType.TOGGLE_DIAGRAM_VISIBILITY: {
                const diagramId = resolveDiagramRef(action.payload.diagramId, createdIds);
                const { visible } = action.payload;
                setPrefs(prev => ({
                    ...prev,
                    hiddenIds: visible
                        ? prev.hiddenIds.filter(id => id !== diagramId)
                        : [...prev.hiddenIds, diagramId],
                }));
                break;
            }
        }
    }, [projectId, diagrams, orderedDiagramIds, setDiagrams, setPrefs]);
};

export default useAnalyticDiagramExecutor;
