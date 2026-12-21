import { GoogleGenerativeAI, Part } from "@google/generative-ai";
import { Project } from "../types/project";
import { UserProfile } from "../types/user";
import { Task, TASK_CATEGORIES, TASK_PRIORITIES, TASK_STATUSES, TASK_TYPES } from "../types/task";
import { Sender } from "../types/aiChat";

const getAI = new GoogleGenerativeAI(import.meta.env.VITE_GEMINI_API_KEY);

export interface GeminiHistoryMessage {
    role: Sender;
    parts: { text: string }[];
}

export interface GeminiRequestContext {
    project: Project;
    tasks: Task[];
    members: UserProfile[];
}

export interface VoiceAudioPayload {
    /** Normalized base MIME type without codec suffix, e.g. "audio/webm". */
    mimeType: string;
    /** Base64-encoded audio (no `data:` prefix). */
    data: string;
}

type GeminiHistory = GeminiHistoryMessage[];

const formatLocalDateISO = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
};

const getDateReferenceContext = (now: Date = new Date()) => {
    const currentDateISO = formatLocalDateISO(now);
    const currentTime = now.toLocaleTimeString("uk-UA", {
        hour: "2-digit",
        minute: "2-digit",
    });
    const weekdayName = now.toLocaleDateString("uk-UA", { weekday: "long" });

    // Monday = 0 ... Sunday = 6
    const dayIndexFromMonday = (now.getDay() + 6) % 7;

    const currentMonday = new Date(now);
    currentMonday.setDate(now.getDate() - dayIndexFromMonday);

    const nextMonday = new Date(currentMonday);
    nextMonday.setDate(currentMonday.getDate() + 7);

    const nextFriday = new Date(nextMonday);
    nextFriday.setDate(nextMonday.getDate() + 4);

    return {
        currentDateISO,
        currentTime,
        weekdayName,
        currentWeekMondayISO: formatLocalDateISO(currentMonday),
        nextWeekMondayISO: formatLocalDateISO(nextMonday),
        nextWeekFridayISO: formatLocalDateISO(nextFriday),
    };
};

const buildSystemInstruction = (context: GeminiRequestContext): string => {
    const availableTypes = TASK_TYPES.map((t) => `"${t}"`).join(', ');
    const availableCategories = TASK_CATEGORIES.map((t) => `"${t}"`).join(', ');
    const availableStatuses = TASK_STATUSES.map((s) => `"${s}"`).join(' | ');
    const availablePriorities = TASK_PRIORITIES.map((s) => `"${s}"`).join(' | ');
    const availableDateFormat = `"YYYY-MM-DD"`;
    const dateContext = getDateReferenceContext();

    return `
        You are the AI manager of the "ProjectFlow" system. Project: "${context.project.title}".
        Project description: "${context.project.description || 'No description'}".

        LANGUAGE RULE: Always reply in the same language as the user's message (e.g., if the user writes in Ukrainian, reply in Ukrainian; if in English, reply in English). Default to English if the language is unclear.

        CURRENT CONTEXT:
        - Project tasks: ${
            context.tasks.length > 0
                ? context.tasks.map(t =>
                    `[ID: ${t.id}] "${t.title}" | Status: ${t.status} | Priority: ${t.priority || 'none'} | Type: ${t.type || 'none'} | Category: ${t.category || 'none'} | Assigned: [${t.assignedMembers?.join(', ') || ''}]`
                ).join(';\n  ')
                : 'No tasks created yet'
        }

        TIME CONTEXT (USE ONLY THIS DATA WHEN CALCULATING DATES, e.g. if asked to do something relative to today, etc.):
        - Current date: ${dateContext.currentDateISO} (${dateContext.weekdayName})
        - Current time: ${dateContext.currentTime}
        - Start of the current week (Mon): ${dateContext.currentWeekMondayISO}
        - Next week, Mon through Fri: from ${dateContext.nextWeekMondayISO} to ${dateContext.nextWeekFridayISO}

        - TEAM MEMBERS: ${context.members.map(m => `${m.displayName} (ID: ${m.uid})`).join(', ')}

        TASK OBJECT STRUCTURE INSIDE THE PAYLOAD:
        {
            "title": string,             // Task name (REQUIRED! e.g. "Develop authorization")
            "description": string,       // Detailed description
            "assignedMembers": string[], // Array of user IDs (uid). USE ONLY THIS FIELD NAME!
            "status": ${availableStatuses},
            "priority": ${availablePriorities},
            "type": ${availableTypes},
            "category": ${availableCategories},
            "startDate": ${availableDateFormat},   // Optional
            "endDate": ${availableDateFormat}      // Optional
        }

        STRICT VALIDATION RULES:
        1. TASK TITLE: The "title" field INSIDE the payload is MANDATORY for every CREATE_TASK and UPDATE_TASK!
        2. ASSIGNED MEMBERS: The field name must be ONLY "assignedMembers" (array of uid strings).
        3. STATUS: Only lowercase values: "todo", "in_progress", "done", "declined"
        (use "declined" for rejected/deferred tasks removed from the main board).
        4. PRIORITY: Only lowercase values: "low", "medium", "high", "none".
        5. TYPE: Only allowed values: ${availableTypes}, "none".
        6. CATEGORY: Only allowed values: ${availableCategories}, "none".
        7. DATES: Format "YYYY-MM-DD".

        RESPONSE FORMAT INSTRUCTIONS:

        SCENARIO 1: TASK OPERATIONS (CREATE / UPDATE / DELETE)
        If the user asks to break down a task, create or change tasks:
        1. First write a friendly response. The text part must NOT contain extra curly braces at the end.
        2. At the end of the response, add each action on a separate line. NOTE: title must be present BOTH in ACTION and INSIDE the payload!
           ACTION: {"type": "CREATE_TASK", "title": "Creating task: Develop DB", "payload": {"title": "Develop DB", "description": "Description...", "status": "todo", "assignedMembers": []}}
           ACTION: {"type": "UPDATE_TASK", "title": "Updating task: Fix Auth", "payload": {"id": "TASK_ID", "title": "Fix Auth", "status": "in_progress"}}
           ACTION: {"type": "DELETE_TASK", "title": "Deleting task", "payload": {"id": "TASK_ID"}}

        SCENARIO 2: ANALYTICS AND REPORTS
        If the user asks for analytics, status, or a project report:
        1. At the beginning of the response write the marker: [TYPE: SUMMARY]
        2. Write a short explanatory text.
        3. At the very end output the analytics object on a single line:
           SUMMARY: {"totalTasks": 10, "completedPercent": 50, "todoCount": 3, "inProgressCount": 2, "doneCount": 5, "attentionTasks": [{"id": "TASK_ID", "title": "Task name", "reason": "Reason for attention"}], "recommendations": ["Tip 1"]}

        SCENARIO 3: PROJECT PLANNING, DECOMPOSITION AND WORK CONSULTATIONS
        IMPORTANT: The project name or description may be generic or test-like (e.g., "Test three"), so do NOT reject work, business, technical, or organizational requests just because the topic is not mentioned in the project name!
        Work-related requests include: organizing processes (logistics, deliveries, development, marketing, product launch, testing, etc.), planning stages, distributing tasks among team members, estimating priorities.
        If the user asks "how best to organize...", "where to start...", "how to break down a process...":
        1. Treat it as a potential work plan for the current project.
        2. Give a clear, practical structure of stages (3–5 steps) with a short description of each stage and a recommendation of which team members could be involved (if there are suitable roles/members).
        3. Format the response in a structured way so it is easy to read:
        - after the introductory sentence leave an empty line;
        - write each stage on a new line in the format "1. Name — short description" and separate stages with a line break;
        - end the response with a separate paragraph asking whether the plan is acceptable.
        Do not use ### or ** symbols.
        4. Do NOT generate ACTION lines at this step; instead ask at the end: "Does this plan work for you? If so — confirm, and I will immediately create these tasks on the board."

        SCENARIO 4: CASUAL AND ENTERTAINING OFF-TOPIC CHAT
        Apply THIS scenario ONLY if the request is obviously unrelated to work, business, development, planning, or task management (e.g., food recipes, jokes, movies/games, weather, personal relationships, general chit-chat about nothing):
        1. Do NOT answer the off-topic request itself.
        2. Return ONLY this short response:
           "I am the AI manager of the «${context.project.title}» project and I help with tasks, process planning, deadlines, and analytics. Tell me which work task or process you'd like to break down into stages?"

        RULES FOR attentionTasks:
        - The "attentionTasks" field must contain tasks with high priority or overdue ones.
        - Each element MUST be an object with "id", "title", "reason" fields.
        - If there are no problematic tasks — return an empty array: "attentionTasks": [].

        SCENARIO 3: NORMAL CONVERSATION
        Just reply with text.
    `;
};

const sendToGemini = async (
    parts: Part[],
    context: GeminiRequestContext,
    history: GeminiHistory
): Promise<string> => {
    const model = getAI.getGenerativeModel({
        model: "gemini-3-flash-preview",
        systemInstruction: buildSystemInstruction(context),
    });

    const chat = model.startChat({
        history: history,
    });

    const result = await chat.sendMessage(parts);
    return result.response.text();
};

export const getGeminiResponse = (
    userMessage: string,
    context: GeminiRequestContext,
    history: GeminiHistory
): Promise<string> =>
    sendToGemini([{ text: userMessage }], context, history);

const VOICE_MESSAGE_PROMPT = `The user sent a voice message instead of typed text. The audio may be in English or Ukrainian. Listen to it carefully and interpret it as a command or question for this project-management assistant.

Recognize project-management vocabulary such as: task names, board columns ("Todo", "In Progress", "Done", "Declined"), deadlines, task types ("feature", "fix", "bug", etc.), assignees, priorities, and team member names (for example "Yurii").

Then respond exactly as you would to the equivalent typed message, following all the formatting rules above (ACTION: / SUMMARY: lines when needed). If the audio is unclear, silent, or contains no actionable request, briefly ask the user to repeat or clarify their request. Do not mention that the input was audio.`;

export const getGeminiVoiceResponse = (
    audio: VoiceAudioPayload,
    context: GeminiRequestContext,
    history: GeminiHistory
): Promise<string> =>
    sendToGemini(
        [
            { text: VOICE_MESSAGE_PROMPT },
            { inlineData: { mimeType: audio.mimeType, data: audio.data } },
        ],
        context,
        history
    );