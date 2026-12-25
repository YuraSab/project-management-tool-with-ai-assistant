import {
    ANALYTIC_NEW_DIAGRAM_REF,
    AnalyticChatAction,
    AnalyticChatActionType,
    AnalyticChatContext,
    AnalyticChatResponse,
    AnalyticCreateDiagramPayload,
    AnalyticUpdateDiagramPayload,
} from "../types/analyticChat";
import { DiagramChartType, DiagramFilters, DiagramMetric } from "../types/projectAnalytics";
import { TASK_CATEGORIES, TASK_STATUSES, TASK_TYPES } from "../types/task";
import { ALL_PRIORITIES, DIAGRAM_CHART_TYPES, DIAGRAM_METRICS } from "../constants/projectAnalytics";
import { isDateRangePreset } from "./dateRangePreset";
import { normalizeDiagramFilters } from "./projectAnalytics";
import { stripUndefined } from "./stripUndefined";

const FALLBACK_MESSAGE = "Sorry, I could not process the analytics response. Please try again.";
const MAX_FALLBACK_LENGTH = 2000;

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null && !Array.isArray(value);

const asNonEmptyString = (value: unknown): string | undefined =>
    typeof value === "string" && value.trim() ? value.trim() : undefined;

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const isDateString = (value: unknown): value is string => {
    if (typeof value !== "string" || !DATE_PATTERN.test(value)) return false;
    return !isNaN(new Date(`${value}T00:00:00`).getTime());
};

// Returns undefined when the field is absent/not an array; otherwise the
// subset of values allowed by the diagram filter contract.
const pickAllowed = <T extends string>(values: unknown, allowed: Iterable<T>): T[] | undefined => {
    if (!Array.isArray(values)) return undefined;
    const allowedSet = new Set<string>(allowed);
    return values.filter((v): v is T => typeof v === "string" && allowedSet.has(v));
};

interface FiltersPatchOptions {
    /** Existing filters for update actions — resolves effective presets. */
    base?: DiagramFilters;
    validMemberIds: ReadonlySet<string>;
}

// Sanitizes a partial filters patch for update_diagram. Manual from/to bounds
// are omitted whenever the effective preset is non-custom, mirroring
// normalizeDiagramFilters so stale frozen dates never sit next to a preset.
const sanitizeFiltersPatch = (
    raw: unknown,
    { base, validMemberIds }: FiltersPatchOptions
): Partial<DiagramFilters> | undefined => {
    if (!isRecord(raw)) return undefined;
    const patch: Partial<DiagramFilters> = {};

    if (isDateRangePreset(raw.deadlinePreset)) patch.deadlinePreset = raw.deadlinePreset;
    if (isDateRangePreset(raw.createdPreset)) patch.createdPreset = raw.createdPreset;

    const deadlinePreset = patch.deadlinePreset ?? base?.deadlinePreset ?? "custom";
    const createdPreset = patch.createdPreset ?? base?.createdPreset ?? "custom";
    if (deadlinePreset === "custom") {
        if (isDateString(raw.deadlineFrom)) patch.deadlineFrom = raw.deadlineFrom;
        if (isDateString(raw.deadlineTo)) patch.deadlineTo = raw.deadlineTo;
    }
    if (createdPreset === "custom") {
        if (isDateString(raw.createdFrom)) patch.createdFrom = raw.createdFrom;
        if (isDateString(raw.createdTo)) patch.createdTo = raw.createdTo;
    }

    const statuses = pickAllowed(raw.statuses, TASK_STATUSES);
    if (statuses) patch.statuses = statuses;
    const priorities = pickAllowed(raw.priorities, ALL_PRIORITIES);
    if (priorities) patch.priorities = priorities;
    const memberIds = pickAllowed(raw.memberIds, validMemberIds);
    if (memberIds) patch.memberIds = memberIds;
    const includeUnassigned = typeof raw.includeUnassigned === "boolean" ? raw.includeUnassigned : undefined;
    if (includeUnassigned !== undefined) patch.includeUnassigned = includeUnassigned;
    const types = pickAllowed(raw.types, TASK_TYPES);
    if (types) patch.types = types;
    const categories = pickAllowed(raw.categories, TASK_CATEGORIES);
    if (categories) patch.categories = categories;
    const includeNoType = typeof raw.includeNoType === "boolean" ? raw.includeNoType : undefined;
    if (includeNoType !== undefined) patch.includeNoType = includeNoType;
    const includeNoCategory = typeof raw.includeNoCategory === "boolean" ? raw.includeNoCategory : undefined;
    if (includeNoCategory !== undefined) patch.includeNoCategory = includeNoCategory;
    const includeNoPriority = typeof raw.includeNoPriority === "boolean" ? raw.includeNoPriority : undefined;
    if (includeNoPriority !== undefined) patch.includeNoPriority = includeNoPriority;
    const includeNoDeadline = typeof raw.includeNoDeadline === "boolean" ? raw.includeNoDeadline : undefined;
    if (includeNoDeadline !== undefined) patch.includeNoDeadline = includeNoDeadline;

    return Object.keys(patch).length > 0 ? patch : undefined;
};

interface ActionValidationContext {
    diagramIds: ReadonlySet<string>;
    diagramsById: Map<string, AnalyticChatContext["diagrams"][number]>;
    memberIds: ReadonlySet<string>;
}

// "__new__" references a diagram created earlier in the same response — its
// real id does not exist yet, so it bypasses the known-id check.
const isKnownDiagramRef = (id: string, ctx: ActionValidationContext): boolean =>
    id === ANALYTIC_NEW_DIAGRAM_REF || ctx.diagramIds.has(id);

const buildValidationContext = (context: AnalyticChatContext): ActionValidationContext => ({
    diagramIds: new Set(context.diagrams.map(d => d.id)),
    diagramsById: new Map(context.diagrams.map(d => [d.id, d])),
    memberIds: new Set(context.members.map(m => m.id)),
});

const actionTitle = (raw: Record<string, unknown>): string =>
    asNonEmptyString(raw.title) ?? "";

const sanitizeCreatePayload = (raw: unknown): AnalyticCreateDiagramPayload | null => {
    if (!isRecord(raw)) return null;
    const chartType = typeof raw.chartType === "string" && (DIAGRAM_CHART_TYPES as readonly string[]).includes(raw.chartType)
        ? raw.chartType as DiagramChartType
        : undefined;
    const metric = typeof raw.metric === "string" && (DIAGRAM_METRICS as readonly string[]).includes(raw.metric)
        ? raw.metric as DiagramMetric
        : undefined;
    // chartType and metric are essential — an action without them is malformed.
    if (!chartType || !metric) return null;

    return stripUndefined({
        name: asNonEmptyString(raw.name) ?? "New Diagram",
        chartType,
        metric,
        filters: isRecord(raw.filters) ? normalizeDiagramFilters(raw.filters) : undefined,
        defaultVisible: typeof raw.defaultVisible === "boolean" ? raw.defaultVisible : undefined,
    });
};

const sanitizeUpdatePayload = (
    raw: unknown,
    ctx: ActionValidationContext
): AnalyticUpdateDiagramPayload | null => {
    if (!isRecord(raw)) return null;
    const diagramId = asNonEmptyString(raw.diagramId);
    if (!diagramId || !isKnownDiagramRef(diagramId, ctx)) return null;

    const payload: AnalyticUpdateDiagramPayload = { diagramId };
    const name = asNonEmptyString(raw.name);
    if (name) payload.name = name;
    if (typeof raw.chartType === "string" && (DIAGRAM_CHART_TYPES as readonly string[]).includes(raw.chartType)) {
        payload.chartType = raw.chartType as DiagramChartType;
    }
    if (typeof raw.metric === "string" && (DIAGRAM_METRICS as readonly string[]).includes(raw.metric)) {
        payload.metric = raw.metric as DiagramMetric;
    }
    if (typeof raw.defaultVisible === "boolean") payload.defaultVisible = raw.defaultVisible;
    const filters = sanitizeFiltersPatch(raw.filters, {
        base: ctx.diagramsById.get(diagramId)?.filters,
        validMemberIds: ctx.memberIds,
    });
    if (filters) payload.filters = filters;

    // An update that changes nothing is malformed.
    return Object.keys(payload).length > 1 ? payload : null;
};

const sanitizeAction = (raw: unknown, ctx: ActionValidationContext): AnalyticChatAction | null => {
    if (!isRecord(raw) || typeof raw.type !== "string") return null;
    const title = actionTitle(raw);

    switch (raw.type) {
        case AnalyticChatActionType.CREATE_DIAGRAM: {
            const payload = sanitizeCreatePayload(raw.payload);
            return payload ? { type: AnalyticChatActionType.CREATE_DIAGRAM, title, payload } : null;
        }
        case AnalyticChatActionType.UPDATE_DIAGRAM: {
            const payload = sanitizeUpdatePayload(raw.payload, ctx);
            return payload ? { type: AnalyticChatActionType.UPDATE_DIAGRAM, title, payload } : null;
        }
        case AnalyticChatActionType.DELETE_DIAGRAM: {
            if (!isRecord(raw.payload)) return null;
            const diagramId = asNonEmptyString(raw.payload.diagramId);
            if (!diagramId || !isKnownDiagramRef(diagramId, ctx)) return null;
            return { type: AnalyticChatActionType.DELETE_DIAGRAM, title, payload: { diagramId } };
        }
        case AnalyticChatActionType.REORDER_DIAGRAMS: {
            if (!isRecord(raw.payload)) return null;
            const rawIds = Array.isArray(raw.payload.diagramIds) ? raw.payload.diagramIds : [];
            const ids = rawIds.filter(
                (v): v is string => typeof v === "string" && isKnownDiagramRef(v, ctx)
            );
            const uniqueIds = [...new Set(ids)];
            if (uniqueIds.length === 0) return null;
            return { type: AnalyticChatActionType.REORDER_DIAGRAMS, title, payload: { diagramIds: uniqueIds } };
        }
        case AnalyticChatActionType.TOGGLE_DIAGRAM_VISIBILITY: {
            if (!isRecord(raw.payload)) return null;
            const diagramId = asNonEmptyString(raw.payload.diagramId);
            if (!diagramId || !isKnownDiagramRef(diagramId, ctx)) return null;
            if (typeof raw.payload.visible !== "boolean") return null;
            return {
                type: AnalyticChatActionType.TOGGLE_DIAGRAM_VISIBILITY,
                title,
                payload: { diagramId, visible: raw.payload.visible },
            };
        }
        default:
            return null;
    }
};

// Extracts the first balanced-ish JSON object (also handles ```json fences).
const extractJsonText = (raw: string): string => {
    const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const candidate = fenced ? fenced[1] : raw;
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start === -1 || end <= start) return "";
    return candidate.slice(start, end + 1);
};

// Readable fallback when the model did not return the JSON envelope: plain
// text is shown as-is, anything JSON-looking collapses to a safe message.
const extractFallbackMessage = (raw: string): string => {
    const text = raw.replace(/```(?:json)?/gi, "").trim();
    if (!text) return FALLBACK_MESSAGE;
    if (text.startsWith("{") || text.startsWith("[")) return FALLBACK_MESSAGE;
    return text.length > MAX_FALLBACK_LENGTH ? `${text.slice(0, MAX_FALLBACK_LENGTH)}…` : text;
};

// Parses the strict JSON envelope { message, actions? } and validates every
// action against the live context — unknown diagramIds, invalid enums and
// malformed payloads are stripped rather than propagated to executors.
export const parseAnalyticChatResponse = (
    rawResponse: string,
    context: AnalyticChatContext
): AnalyticChatResponse => {
    const fallbackMessage = extractFallbackMessage(rawResponse);
    const jsonText = extractJsonText(rawResponse);
    if (!jsonText) return { message: fallbackMessage };

    let parsed: unknown;
    try {
        parsed = JSON.parse(jsonText);
    } catch {
        return { message: fallbackMessage };
    }
    if (!isRecord(parsed)) return { message: fallbackMessage };

    const message = asNonEmptyString(parsed.message) ?? fallbackMessage;
    const ctx = buildValidationContext(context);
    const rawActions = Array.isArray(parsed.actions) ? parsed.actions : [];

    let droppedCount = 0;
    const actions = rawActions
        .map(raw => {
            const action = sanitizeAction(raw, ctx);
            if (!action) {
                droppedCount += 1;
                console.warn("AnalyticChat: dropped invalid action", raw);
            }
            return action;
        })
        .filter((a): a is AnalyticChatAction => a !== null);

    // The model claimed changes but nothing executable survived validation —
    // surface a hint instead of letting the prose claim go unnoticed.
    const warning = rawActions.length > 0 && actions.length === 0
        ? "No executable diagram changes were returned — try phrasing it more specifically or retrying."
        : droppedCount > 0
            ? `${droppedCount} suggested change(s) were invalid and skipped.`
            : undefined;

    return { message, actions: actions.length > 0 ? actions : undefined, warning };
};
