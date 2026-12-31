import { RiskChatContext, RiskChatResponse, RiskDraftChange, RiskDraftField, RiskTaskDraft } from "../types/riskChat";
import { TASK_STATUSES } from "../types/task";
import { ALL_PRIORITIES } from "../constants/projectAnalytics";

const FALLBACK_MESSAGE = "Sorry, I could not process the risk response. Please try again.";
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

const DRAFT_FIELDS: readonly RiskDraftField[] = ["status", "priority", "deadline", "assignee", "check_in"];

interface DraftValidationContext {
    taskIds: ReadonlySet<string>;
    taskTitles: Map<string, string>;
    memberIds: ReadonlySet<string>;
}

const buildValidationContext = (context: RiskChatContext): DraftValidationContext => ({
    taskIds: new Set(context.tasks.map(t => t.id)),
    taskTitles: new Map(context.tasks.map(t => [t.id, t.title])),
    memberIds: new Set(context.members.map(m => m.id)),
});

// Per-field validation of the proposed "to" value; "from" is display-only.
const isValidDraftTarget = (field: RiskDraftField, to: string, ctx: DraftValidationContext): boolean => {
    switch (field) {
        case "status":
            return (TASK_STATUSES as readonly string[]).includes(to);
        case "priority":
            return (ALL_PRIORITIES as readonly string[]).includes(to);
        case "deadline":
            return isDateString(to) || to === "none";
        case "assignee":
            return to === "unassigned" || ctx.memberIds.has(to);
        case "check_in":
            // activity refresh only — any short note is acceptable as "to"
            return true;
        default:
            return false;
    }
};

const sanitizeChange = (raw: unknown, ctx: DraftValidationContext): RiskDraftChange | null => {
    if (!isRecord(raw)) return null;
    const field = typeof raw.field === "string" && (DRAFT_FIELDS as readonly string[]).includes(raw.field)
        ? raw.field as RiskDraftField
        : undefined;
    const to = asNonEmptyString(raw.to);
    if (!field || !to || !isValidDraftTarget(field, to, ctx)) return null;
    return { field, from: asNonEmptyString(raw.from) ?? "", to };
};

const sanitizeDraft = (raw: unknown, ctx: DraftValidationContext): RiskTaskDraft | null => {
    if (!isRecord(raw)) return null;
    const taskId = asNonEmptyString(raw.taskId);
    if (!taskId || !ctx.taskIds.has(taskId)) return null;

    const rawChanges = Array.isArray(raw.changes) ? raw.changes : [];
    const changes = rawChanges
        .map(c => sanitizeChange(c, ctx))
        .filter((c): c is RiskDraftChange => c !== null);
    // a draft with no surviving changes is malformed
    if (changes.length === 0) return null;

    return {
        taskId,
        taskTitle: ctx.taskTitles.get(taskId) ?? taskId,
        summary: asNonEmptyString(raw.summary) ?? "",
        changes,
    };
};

// Extracts the first JSON object (also handles ```json fences).
const extractJsonText = (raw: string): string => {
    const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const candidate = fenced ? fenced[1] : raw;
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start === -1 || end <= start) return "";
    return candidate.slice(start, end + 1);
};

const extractFallbackMessage = (raw: string): string => {
    const text = raw.replace(/```(?:json)?/gi, "").trim();
    if (!text) return FALLBACK_MESSAGE;
    if (text.startsWith("{") || text.startsWith("[")) return FALLBACK_MESSAGE;
    return text.length > MAX_FALLBACK_LENGTH ? `${text.slice(0, MAX_FALLBACK_LENGTH)}…` : text;
};

// Parses the strict JSON envelope { message, drafts? } — unknown taskIds,
// invalid fields and malformed changes are stripped before rendering.
export const parseRiskChatResponse = (
    rawResponse: string,
    context: RiskChatContext
): RiskChatResponse => {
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
    const rawDrafts = Array.isArray(parsed.drafts) ? parsed.drafts : [];

    let droppedCount = 0;
    const drafts = rawDrafts
        .map(raw => {
            const draft = sanitizeDraft(raw, ctx);
            if (!draft) {
                droppedCount += 1;
                console.warn("RiskChat: dropped invalid draft", raw);
            }
            return draft;
        })
        .filter((d): d is RiskTaskDraft => d !== null);

    const warning = rawDrafts.length > 0 && drafts.length === 0
        ? "No valid task fixes were returned — try phrasing it more specifically or retrying."
        : droppedCount > 0
            ? `${droppedCount} suggested change(s) were invalid and skipped.`
            : undefined;

    return { message, drafts: drafts.length > 0 ? drafts : undefined, warning };
};
