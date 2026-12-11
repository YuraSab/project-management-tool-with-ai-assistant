import { doc, getDoc, setDoc } from "firebase/firestore";
import { AIChatMessage } from "../store/aiChatStore";
import { db } from "../firebase";
import { stripUndefined } from "../utils/stripUndefined";

const AI_CHAT_COLLECTION = "aiChats";

export const getAIChatMessages = async (
    projectId: string, userId: string
): Promise<AIChatMessage[] | null> => {
    if (!projectId || !userId) return null;

    const ref = doc(db, AI_CHAT_COLLECTION, `${projectId}_${userId}`);
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;

    const data = snap.data();
    if (!data || !Array.isArray(data.messages)) return [];

    return data.messages;
}

export const saveAIChatMessages = async (
    projectId: string, userId: string, messages: AIChatMessage[]
): Promise<void> => {
    if (!projectId || !userId) return;

    const ref = doc(db, AI_CHAT_COLLECTION, `${projectId}_${userId}`);
    const sanitizedMessages = stripUndefined(messages);
    
    await setDoc(
        ref,
        {
            projectId,
            userId,
            messages: sanitizedMessages,
            updatedAt: Date.now(),
        },
        { merge: true }
    );
}

export const clearAIChatMessages = async (
    projectId: string, userId: string
): Promise<void> => {
    if (!projectId || !userId) return;

    const ref = doc(db, AI_CHAT_COLLECTION, `${projectId}_${userId}`);
    
    await setDoc(
        ref,
        {
            projectId,
            userId,
            messages: [],
            updatedAt: Date.now(),
        },
        { merge: true }
    );
}