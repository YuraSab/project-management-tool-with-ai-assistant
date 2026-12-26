import { doc, getDoc, setDoc } from "firebase/firestore";
import { AIChatMessage } from "../store/aiChatStore";
import { db } from "../firebase";
import { stripUndefined } from "../utils/stripUndefined";

const AI_CHAT_COLLECTION = "aiChats";

// `scope` namespaces the document id so domain chats (kanban tasks vs.
// analytics diagrams) keep separate histories under the same collection.
const chatDocId = (projectId: string, userId: string, scope: string): string =>
    scope ? `${projectId}_${userId}_${scope}` : `${projectId}_${userId}`;

export const getAIChatMessages = async <T = AIChatMessage>(
    projectId: string, userId: string, scope = ""
): Promise<T[] | null> => {
    if (!projectId || !userId) return null;

    const ref = doc(db, AI_CHAT_COLLECTION, chatDocId(projectId, userId, scope));
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;

    const data = snap.data();
    if (!data || !Array.isArray(data.messages)) return [];

    return data.messages as T[];
}

export const saveAIChatMessages = async <T = AIChatMessage>(
    projectId: string, userId: string, messages: T[], scope = ""
): Promise<void> => {
    if (!projectId || !userId) return;

    const ref = doc(db, AI_CHAT_COLLECTION, chatDocId(projectId, userId, scope));
    const sanitizedMessages = stripUndefined(messages);

    await setDoc(
        ref,
        stripUndefined({
            projectId,
            userId,
            scope: scope || undefined,
            messages: sanitizedMessages,
            updatedAt: Date.now(),
        }),
        { merge: true }
    );
}

export const clearAIChatMessages = async (
    projectId: string, userId: string, scope = ""
): Promise<void> => {
    if (!projectId || !userId) return;

    const ref = doc(db, AI_CHAT_COLLECTION, chatDocId(projectId, userId, scope));

    await setDoc(
        ref,
        stripUndefined({
            projectId,
            userId,
            scope: scope || undefined,
            messages: [],
            updatedAt: Date.now(),
        }),
        { merge: true }
    );
}
