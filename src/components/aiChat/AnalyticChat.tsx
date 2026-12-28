import React, { useMemo } from 'react';
import { Trash2, X } from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { Sender } from "../../types/aiChat";
import { HighlightColor, Theme, UserProfile } from "../../types/user";
import { DiagramConfig } from "../../types/projectAnalytics";
import { AnalyticActionExecutionContext, AnalyticChatAction } from "../../types/analyticChat";
import { GeminiHistoryMessage } from "../../services/geminiClient";
import { getAnalyticsGeminiResponse, getAnalyticsGeminiVoiceResponse } from "../../services/analyticsAiService";
import { buildAnalyticsChatContext } from "../../services/analyticsChatContext";
import { getAIErrorMessage, useAiChatController } from "../../hooks/aiChat/useAiChatController";
import type { RecordedVoiceAudio } from "../../hooks/aiChat/useVoiceRecording";
import { useProjectControlStore } from "../../store/projectControlStore";
import { useProfileStore } from "../../store/profileStore";
import { ANALYTIC_INITIAL_MESSAGE, AnalyticChatMessage, useAnalyticChatStore } from "../../store/analyticChatStore";
import { GeminiIcon } from "../../ui";
import { clearAIChatMessages, getAIChatMessages, saveAIChatMessages } from '../../services/aiChatService';
import ChatShell from "./ChatShell";
import ChatInput from "./ChatInput";
import AnalyticMessages from "./AnalyticMessages";
import styles from './AIChat.module.css';
import Loader from '../loader/Loader';

const ANALYTICS_CHAT_SCOPE = 'analytics';

interface AnalyticChatProps {
    diagrams: DiagramConfig[];
    members: UserProfile[];
    userId: string;
    onClose: () => void;
    /** Ids currently hidden via diagramPreferencesService (for preview diffs). */
    hiddenDiagramIds?: string[];
    /** Executes one validated action against the real diagram services. */
    onExecuteAction?: (action: AnalyticChatAction, ctx: AnalyticActionExecutionContext) => Promise<string | void>;
    /** Panel visibility — reopening re-triggers the scroll-to-latest behavior. */
    isOpen?: boolean;
}

const AnalyticChat = ({ diagrams, members, userId, onClose, hiddenDiagramIds = [], onExecuteAction, isOpen = true }: AnalyticChatProps) => {
    const profile = useProfileStore((state) => state.profile);
    const selectedProject = useProjectControlStore((state) => state.selectedProject)
    const { messages, setMessages, addMessage, clearChat, hydratedKey, setHydratedKey, } = useAnalyticChatStore(useShallow((state) => ({
        messages: state.messages,
        setMessages: state.setMessages,
        addMessage: state.addMessage,
        clearChat: state.clearChat,
        hydratedKey: state.hydratedKey,
        setHydratedKey: state.setHydratedKey,
    })));

    const projectId = selectedProject?.id;
    const chatKey = projectId && userId ? `${projectId}_${userId}_${ANALYTICS_CHAT_SCOPE}` : null;

    const persistence = useMemo(() => {
        if (!projectId || !userId) return undefined;
        return {
            loadMessages: () => getAIChatMessages<AnalyticChatMessage>(projectId, userId, ANALYTICS_CHAT_SCOPE),
            saveMessages: (msgs: AnalyticChatMessage[]) => saveAIChatMessages<AnalyticChatMessage>(projectId, userId, msgs, ANALYTICS_CHAT_SCOPE),
            clearMessages: () => clearAIChatMessages(projectId, userId, ANALYTICS_CHAT_SCOPE),
        };
    }, [projectId, userId]);

    const buildGeminiHistory = (): GeminiHistoryMessage[] =>
        messages
            .filter((m, index) => !(index === 0 && m.role === Sender.model))
            .map(m => ({
                role: m.role,
                parts: [{ text: m.text }]
            }));

    const handleSubmit = async (displayText: string, audio: RecordedVoiceAudio | null) => {
        if (!selectedProject) return;

        addMessage({ role: Sender.user, text: displayText });

        try {
            const context = buildAnalyticsChatContext({
                project: selectedProject,
                diagrams,
                members,
                userId,
            });
            const history = buildGeminiHistory();
            const { message, actions, warning } = audio
                ? await getAnalyticsGeminiVoiceResponse(audio, context, history)
                : await getAnalyticsGeminiResponse(displayText, context, history);

            addMessage({
                role: Sender.model,
                text: message,
                hint: warning,
                actionItems: actions && actions.length > 0
                    ? actions.map(action => ({ action, status: 'pending' as const }))
                    : undefined,
            });
        } catch (error) {
            console.error("Analytics AI Error:", error);
            addMessage({
                role: Sender.model,
                text: getAIErrorMessage(error)
            });
        }
    };

    const chat = useAiChatController<AnalyticChatMessage>({
        chatKey,
        store: { messages, setMessages, addMessage, clearChat, hydratedKey, setHydratedKey },
        initialMessage: ANALYTIC_INITIAL_MESSAGE,
        persistence,
        canSubmit: Boolean(selectedProject),
        onSubmit: handleSubmit,
        isOpen,
    });

    const highlightColor = profile?.highlightColor ?? HighlightColor.Purple;

    return (
        <ChatShell
            style={{
                 // same surface logic as KanbanChat: dark panel bg, white card in light
                 backgroundColor: profile?.theme === Theme.Black ? '#1e1e1e' : '#ffffff',
                 '--local-color': `var(--color-${highlightColor})`,
            } as React.CSSProperties}
            headerStyle={{borderBottom: `1px solid ${profile?.highlightColor}44`}}
            title={<>
                <GeminiIcon size={24}/>
                <span>Analytics Assistant</span>
            </>}
            headerActions={<>
                <Trash2 size={18} className={styles.icon} onClick={chat.handleClearChat}/>
                <X size={24} className={styles.icon} onClick={onClose}/>
            </>}
            isLoading={chat.isLoading}
            typingIcon={<GeminiIcon size={28}/>}
            scrollAnchorRef={chat.messagesEndRef}
            inputArea={
                <ChatInput
                    value={chat.inputValue}
                    onChange={chat.handleInput}
                    onKeyDown={chat.handleKeyDown}
                    onSend={chat.handleSend}
                    onStartRecording={chat.handleStartRecording}
                    onSendVoice={chat.handleSendVoice}
                    isRecording={chat.isRecording}
                    isLoading={chat.isLoading}
                    isVoiceSupported={chat.isVoiceSupported}
                    placeholder={chat.isLoading ? 'Please wait for the AI agent`s  response...' : 'Ask about or edit diagrams...'}
                    textareaRef={chat.textareaRef}
                    textareaStyle={{border: `1px solid ${profile?.highlightColor}44`}}
                />
            }
        >
            {(projectId && userId && chat.isHydrated)
                ? <AnalyticMessages diagrams={diagrams} members={members} hiddenDiagramIds={hiddenDiagramIds} onExecuteAction={onExecuteAction}/>
                : <Loader variant="section"/>
            }
        </ChatShell>
    );
};

export default AnalyticChat;
