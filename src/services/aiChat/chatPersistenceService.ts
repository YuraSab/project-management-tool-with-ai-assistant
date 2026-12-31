import { collection, doc, getDoc, setDoc, type DocumentData } from "firebase/firestore";
import { db } from "../../firebase";
import { stripUndefined } from "../../utils/stripUndefined";

export const AI_CHAT_SCOPES = ["board", "analytics", "risks"] as const;
export type AiChatScope = (typeof AI_CHAT_SCOPES)[number];

const AI_CHATS_COLLECTION = "aiChats";
const HISTORY_DOC_ID = "history";

// `aiChats/{projectId}_{userId}` doubles as the legacy board document (its
// `messages` field is the pre-subcollection history) and as the parent of the
// per-scope subcollections — subcollection writes never touch those fields.
const ownerDocId = (projectId: string, userId: string): string => `${projectId}_${userId}`;

const ownerRef = (projectId: string, userId: string) =>
    doc(db, AI_CHATS_COLLECTION, ownerDocId(projectId, userId));

const historyRef = (projectId: string, userId: string, scope: AiChatScope) =>
    doc(collection(ownerRef(projectId, userId), scope), HISTORY_DOC_ID);

const extractMessages = <T>(data: DocumentData | undefined): T[] | null => {
    if (!data || !Array.isArray(data.messages)) return data ? [] : null;
    return data.messages as T[];
};

export const getScopedChatMessages = async <T = unknown>(
    projectId: string, userId: string, scope: AiChatScope
): Promise<T[] | null> => {
    if (!projectId || !userId) return null;

    const snap = await getDoc(historyRef(projectId, userId, scope));
    if (snap.exists()) return extractMessages<T>(snap.data());

    // Non-destructive fallback: only the board chat had a legacy flat record —
    // the owner doc itself. Analytics/risks never fall back.
    if (scope !== "board") return null;

    const legacy = await getDoc(ownerRef(projectId, userId));
    if (!legacy.exists()) return null;
    return extractMessages<T>(legacy.data());
};

export const saveScopedChatMessages = async <T = unknown>(
    projectId: string, userId: string, messages: T[], scope: AiChatScope
): Promise<void> => {
    if (!projectId || !userId) return;

    await setDoc(
        historyRef(projectId, userId, scope),
        stripUndefined({
            projectId,
            userId,
            scope,
            messages: stripUndefined(messages),
            updatedAt: Date.now(),
        }),
        { merge: true }
    );
};

export const clearScopedChatMessages = async (
    projectId: string, userId: string, scope: AiChatScope
): Promise<void> => {
    if (!projectId || !userId) return;

    await setDoc(
        historyRef(projectId, userId, scope),
        stripUndefined({
            projectId,
            userId,
            scope,
            messages: [],
            updatedAt: Date.now(),
        }),
        { merge: true }
    );
};
