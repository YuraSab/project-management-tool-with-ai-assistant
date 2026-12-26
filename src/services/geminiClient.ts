import { GoogleGenerativeAI, Part } from "@google/generative-ai";
import { Sender } from "../types/aiChat";

const getAI = new GoogleGenerativeAI(import.meta.env.VITE_GEMINI_API_KEY);

const GEMINI_MODEL = "gemini-3-flash-preview";

export interface GeminiHistoryMessage {
    role: Sender;
    parts: { text: string }[];
}

export type GeminiHistory = GeminiHistoryMessage[];

export interface VoiceAudioPayload {
    /** Normalized base MIME type without codec suffix, e.g. "audio/webm". */
    mimeType: string;
    /** Base64-encoded audio (no `data:` prefix). */
    data: string;
}

export interface GeminiRequest {
    parts: Part[];
    systemInstruction: string;
    history: GeminiHistory;
}

const formatLocalDateISO = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
};

export const getDateReferenceContext = (now: Date = new Date()) => {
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

// Shared Gemini transport: every domain (kanban tasks, analytics diagrams)
// supplies its own system instruction + history and gets raw text back.
export const sendGeminiMessage = async ({
    parts,
    systemInstruction,
    history,
}: GeminiRequest): Promise<string> => {
    const model = getAI.getGenerativeModel({
        model: GEMINI_MODEL,
        systemInstruction,
    });

    const chat = model.startChat({
        history,
    });

    const result = await chat.sendMessage(parts);
    return result.response.text();
};
