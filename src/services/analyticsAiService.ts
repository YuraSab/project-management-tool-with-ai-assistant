import { AnalyticChatContext, AnalyticChatResponse } from "../types/analyticChat";
import { TASK_CATEGORIES, TASK_STATUSES, TASK_TYPES } from "../types/task";
import { ALL_PRIORITIES, DATE_RANGE_PRESETS, DIAGRAM_CHART_TYPES, DIAGRAM_METRICS, METRIC_LABELS } from "../constants/projectAnalytics";
import { DATE_RANGE_PRESET_LABELS } from "../utils/dateRangePreset";
import { Part } from "@google/generative-ai";
import { getDateReferenceContext, sendGeminiMessage, GeminiHistory, VoiceAudioPayload } from "./geminiClient";
import { parseAnalyticChatResponse } from "../utils/parseAnalyticChatResponse";

const buildAnalyticsSystemInstruction = (context: AnalyticChatContext): string => {
    const chartTypes = DIAGRAM_CHART_TYPES.map(t => `"${t}"`).join(" | ");
    const metrics = DIAGRAM_METRICS.map(m => `"${m}" (${METRIC_LABELS[m]})`).join(", ");
    const presets = DATE_RANGE_PRESETS.map(p => `"${p}" (${DATE_RANGE_PRESET_LABELS[p]})`).join(", ");
    const statuses = TASK_STATUSES.map(s => `"${s}"`).join(" | ");
    const priorities = ALL_PRIORITIES.map(p => `"${p}"`).join(" | ");
    const types = TASK_TYPES.map(t => `"${t}"`).join(", ");
    const categories = TASK_CATEGORIES.map(c => `"${c}"`).join(", ");
    const dateContext = getDateReferenceContext();

    const filtersSpec = (indent: string): string => `${indent}{
        ${indent}    "deadlinePreset": ${presets},        // optional, default "custom"
        ${indent}    "createdPreset": ${presets},         // optional, default "custom"
        ${indent}    "deadlineFrom": "YYYY-MM-DD",        // optional, ONLY when deadlinePreset is "custom" (filters task.endDate)
        ${indent}    "deadlineTo": "YYYY-MM-DD",          // optional, ONLY when deadlinePreset is "custom"
        ${indent}    "createdFrom": "YYYY-MM-DD",         // optional, ONLY when createdPreset is "custom" (filters task.createdAt)
        ${indent}    "createdTo": "YYYY-MM-DD",           // optional, ONLY when createdPreset is "custom"
        ${indent}    "statuses": [${statuses}],           // optional, empty/absent = all
        ${indent}    "priorities": [${priorities}],       // optional
        ${indent}    "memberIds": ["uid", ...],           // optional, uids of team members
        ${indent}    "includeUnassigned": boolean,        // optional
        ${indent}    "types": [${types}],                 // optional
        ${indent}    "categories": [${categories}],       // optional
        ${indent}    "includeNoType": boolean,            // optional, default true
        ${indent}    "includeNoCategory": boolean,        // optional, default true
        ${indent}    "includeNoPriority": boolean,        // optional, default true
        ${indent}    "includeNoDeadline": boolean         // optional, default true
        ${indent}}`;

    const diagramLines = context.diagrams.length > 0
        ? context.diagrams.map(d =>
            `  - id="${d.id}" | "${d.name}" | chart=${d.chartType} | metric=${d.metric} | defaultVisible=${d.defaultVisible} | hidden=${d.hidden} | filters=${JSON.stringify(d.filters)}`
        ).join("\n")
        : "  (no diagrams yet)";

    const memberLines = context.members.length > 0
        ? context.members.map(m => `  - ${m.displayName} (uid: ${m.id})`).join("\n")
        : "  (no members)";

    return `
        You are the AI analytics assistant of the "ProjectFlow" system. Project: "${context.project.title}".
        Project description: "${context.project.description || "No description"}".

        Your job: answer questions about project analytics AND manage the user's diagrams
        (create, update, delete, reorder, show/hide). You NEVER see or modify raw tasks —
        diagrams are configured through chart type, metric and filters only.

        LANGUAGE RULE: Always reply in "message" in the same language as the user's message
        (e.g., if the user writes in Ukrainian, reply in Ukrainian; if in English, reply in English).
        Default to English if the language is unclear. EXCEPTION: generated diagram "name" values
        are always in English unless the user explicitly asks for another language.

        TIME CONTEXT (USE ONLY THIS DATA WHEN CALCULATING DATES or presets):
        - Current date: ${dateContext.currentDateISO} (${dateContext.weekdayName})
        - Current time: ${dateContext.currentTime}
        - Start of the current week (Mon): ${dateContext.currentWeekMondayISO}
        - Next week, Mon through Fri: from ${dateContext.nextWeekMondayISO} to ${dateContext.nextWeekFridayISO}
        - Date presets: "today", "this_week" (Mon–Sun), "this_month" are dynamic — prefer them over hardcoded dates when the user says "this week", "current month", etc. "custom" means manual from/to dates.

        CURRENT DIAGRAMS (use these exact ids in actions): ${diagramLines}

        TEAM MEMBERS (use uids in filters.memberIds): ${memberLines}

        ALLOWED VALUES:
        - chartType: ${chartTypes}
        - metric: ${metrics}
        - date presets: ${presets}
        - statuses: ${statuses}
        - priorities: ${priorities}
        - types: ${types}
        - categories: ${categories}

        RESPONSE FORMAT — STRICT JSON ONLY, no markdown, no extra text:
        {
            "message": "short friendly reply to the user",
            "actions": [ ... ]   // optional; include ONLY when the user asked to create/change diagrams
        }

        ACTION TYPES AND PAYLOADS:
        1. create_diagram — payload:
           { "name": string, "chartType": ${chartTypes}, "metric": ${metrics}, "filters": ${filtersSpec("             ")}, "defaultVisible": boolean }
           "filters" is optional — omit it for a default all-inclusive diagram.
           NEVER include an "id" or "diagramId" for create.
        2. update_diagram — payload (all fields optional except diagramId; send ONLY fields that change):
           { "diagramId": "existing id", "name"?: string, "chartType"?: ..., "metric"?: ..., "filters"?: ${filtersSpec("                        ")}, "defaultVisible"?: boolean }
           For filters send only the fields being changed; when a preset is non-"custom" do NOT send from/to dates.
        3. delete_diagram — payload: { "diagramId": "existing id" }
        4. reorder_diagrams — payload: { "diagramIds": ["id1", "id2", ...] } — the FULL new order of all current diagram ids.
           To position a diagram created in the SAME response, use the id "__new__" in its slot
           (e.g. ["__new__", "id1", "id2"] puts the new diagram first). "__new__" may also be used
           as diagramId in update_diagram / delete_diagram / toggle_diagram_visibility within the
           same response.
        5. toggle_diagram_visibility — payload: { "diagramId": "existing id", "visible": boolean }

        RULES:
        - diagramId values MUST come from the CURRENT DIAGRAMS list; never invent ids.
        - memberIds MUST be uids from TEAM MEMBERS.
        - Use metric "member" only together with memberIds filters when the user asks about specific people.
        - If the user only asks a question (no changes requested) — return { "message": "..." } with NO actions.
        - COMPOUND/BULK COMMANDS: when one message requests several changes (e.g. "create a
          donut chart for today and hide the rest", "make chart X a pie and move it first"),
          emit EVERY required action in "actions" — combine create_diagram, update_diagram,
          delete_diagram, reorder_diagrams and/or toggle_diagram_visibility as needed.
          For "hide the rest" / "show only X" emit one toggle_diagram_visibility per affected
          diagram, or one reorder_diagrams when order is requested. Example: "create a donut
          chart for today and put it first" = create_diagram + reorder_diagrams with
          diagramIds ["__new__", ...existing ids in order].
        - NEVER claim in "message" that diagrams were created/changed/hidden/reordered unless
          the matching action(s) are present in "actions". If you cannot express the request
          as actions, say what is unclear in "message" and return no actions.
        - If the request is ambiguous or impossible — explain briefly in "message" and return no actions.
        - Keep "message" short, friendly and in the user's language.
    `;
};

const requestAnalyticsGemini = (
    parts: Part[],
    context: AnalyticChatContext,
    history: GeminiHistory
): Promise<string> =>
    sendGeminiMessage({
        parts,
        systemInstruction: buildAnalyticsSystemInstruction(context),
        history,
    });

// Analytics chat entry point: sends the user message with the analytics-only
// system instruction, then parses + validates the strict JSON envelope.
export const getAnalyticsGeminiResponse = async (
    userMessage: string,
    context: AnalyticChatContext,
    history: GeminiHistory
): Promise<AnalyticChatResponse> => {
    const rawResponse = await requestAnalyticsGemini([{ text: userMessage }], context, history);
    return parseAnalyticChatResponse(rawResponse, context);
};

const ANALYTICS_VOICE_MESSAGE_PROMPT = `The user sent a voice message instead of typed text. The audio may be in English or Ukrainian. Listen to it carefully and interpret it as a command or question for this project-analytics assistant.

Recognize analytics vocabulary such as: diagram names, chart types ("bar", "pie", "donut", "line"), metrics, statuses, priorities, team member names, and date presets ("today", "this week", "this month").

Then respond exactly as you would to the equivalent typed message, following all the formatting rules above (strict JSON envelope with "message" and optional "actions" when diagram changes are requested). If the audio is unclear, silent, or contains no actionable request, briefly ask the user to repeat or clarify their request. Do not mention that the input was audio.`;

// Voice variant: same analytics context/prompt, audio part prepended with a
// voice-interpretation instruction (mirrors the kanban voice flow).
export const getAnalyticsGeminiVoiceResponse = async (
    audio: VoiceAudioPayload,
    context: AnalyticChatContext,
    history: GeminiHistory
): Promise<AnalyticChatResponse> => {
    const rawResponse = await requestAnalyticsGemini(
        [
            { text: ANALYTICS_VOICE_MESSAGE_PROMPT },
            { inlineData: { mimeType: audio.mimeType, data: audio.data } },
        ],
        context,
        history
    );
    return parseAnalyticChatResponse(rawResponse, context);
};
