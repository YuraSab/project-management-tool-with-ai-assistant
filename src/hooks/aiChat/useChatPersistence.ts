import { useMemo } from "react";
import { AiChatPersistence } from "./useAiChatController";
import {
    AiChatScope,
    clearScopedChatMessages,
    getScopedChatMessages,
    saveScopedChatMessages,
} from "../../services/aiChat/chatPersistenceService";

interface UseChatPersistenceOptions {
    projectId?: string;
    userId?: string;
    scope: AiChatScope;
}

// Binds one chat scope (board / analytics / risks) to the shared controller's
// persistence adapter. `chatKey` doubles as the hydration marker, so scope or
// project switches always reload that scope's own history.
export const useChatPersistence = <TMessage>({
    projectId,
    userId,
    scope,
}: UseChatPersistenceOptions): { persistence?: AiChatPersistence<TMessage>; chatKey: string | null } =>
    useMemo(() => {
        if (!projectId || !userId) return { persistence: undefined, chatKey: null };
        return {
            chatKey: `${projectId}_${userId}_${scope}`,
            persistence: {
                loadMessages: () => getScopedChatMessages<TMessage>(projectId, userId, scope),
                saveMessages: (messages: TMessage[]) => saveScopedChatMessages<TMessage>(projectId, userId, messages, scope),
                clearMessages: () => clearScopedChatMessages(projectId, userId, scope),
            },
        };
    }, [projectId, userId, scope]);

export default useChatPersistence;
