import React, { useMemo } from 'react';
import { Trash2, X } from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { Sender } from "../../types/aiChat";
import { HighlightColor, Theme } from "../../types/user";
import { parseAIResponse } from "../../utils/parseAIActions";
import { switchRightPanelView } from "../../utils/panelManager";
import { useProjectUsers } from "../../hooks/project/useProjectUsers";
import { useTasks } from "../../hooks/task/useTasks";
import { getGeminiResponse, getGeminiVoiceResponse, GeminiHistoryMessage, GeminiRequestContext } from "../../services/aiService";
import type { RecordedVoiceAudio } from "../../hooks/aiChat/useVoiceRecording";
import { getAIErrorMessage, useAiChatController } from "../../hooks/aiChat/useAiChatController";
import { useProjectControlStore } from "../../store/projectControlStore";
import { useProfileStore } from "../../store/profileStore";
import { AIChatMessage, INITIAL_MESSAGE, useAIChatStore } from "../../store/aiChatStore";
import { GeminiIcon } from "../../ui";
import { clearAIChatMessages, getAIChatMessages, saveAIChatMessages } from '../../services/aiChatService';
import ChatShell from "./ChatShell";
import ChatInput from "./ChatInput";
import KanbanMessages from "./KanbanMessages";
import Loader from '../loader/Loader';
import styles from './AIChat.module.css';

const VOICE_MESSAGE_LABEL = '🎤 Voice message';

interface KanbanChatProps {
    /** Panel visibility — reopening re-triggers the scroll-to-latest behavior. */
    isOpen?: boolean;
}

const KanbanChat = ({ isOpen = true }: KanbanChatProps) => {
    const profile = useProfileStore((state) => state.profile);
    const selectedProject = useProjectControlStore((state) => state.selectedProject)
    const { messages, setMessages, addMessage, clearChat, hydratedKey, setHydratedKey, } = useAIChatStore(useShallow((state) => ({
        messages: state.messages,
        setMessages: state.setMessages,
        addMessage: state.addMessage,
        clearChat: state.clearChat,
        hydratedKey: state.hydratedKey,
        setHydratedKey: state.setHydratedKey,
    })));

    const projectId = selectedProject?.id;
    const userId = profile?.uid;
    const chatKey = projectId && userId ? `${projectId}_${userId}` : null;

    const {data: projectTasks} = useTasks(projectId || '', userId || '');
    const {data: projectUsers} = useProjectUsers(selectedProject?.assignedMembers || []);

    const persistence = useMemo(() => {
        if (!projectId || !userId) return undefined;
        return {
            loadMessages: () => getAIChatMessages(projectId, userId),
            saveMessages: (msgs: AIChatMessage[]) => saveAIChatMessages(projectId, userId, msgs),
            clearMessages: () => clearAIChatMessages(projectId, userId),
        };
    }, [projectId, userId]);

    const buildGeminiContext = (): GeminiRequestContext => ({
        project: selectedProject!,
        tasks: projectTasks || [],
        members: projectUsers || [],
    });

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
            const context = buildGeminiContext();
            const history = buildGeminiHistory();
            const aiRawResponse = audio
                ? await getGeminiVoiceResponse(audio, context, history)
                : await getGeminiResponse(displayText, context, history);
            const { cleanText, actions, summary } = parseAIResponse(aiRawResponse);

            addMessage({
                role: Sender.model,
                text: cleanText,
                pendingActions: actions.length > 0 ? actions : undefined,
                summary: summary
            });
        } catch (error) {
            console.error("AI Error:", error);
            addMessage({
                role: Sender.model,
                text: getAIErrorMessage(error)
            });
        }
    };

    const chat = useAiChatController<AIChatMessage>({
        chatKey,
        store: { messages, setMessages, addMessage, clearChat, hydratedKey, setHydratedKey },
        initialMessage: INITIAL_MESSAGE,
        persistence,
        canSubmit: Boolean(selectedProject),
        onSubmit: handleSubmit,
        voiceMessageLabel: VOICE_MESSAGE_LABEL,
        isOpen,
    });

    const highlightColor = profile?.highlightColor ?? HighlightColor.Purple;

    return (
        <ChatShell
            style={{
                 backgroundColor: profile?.theme === Theme.Black ? '#1e1e1e' : '#ffffff',
                 '--local-color': `var(--color-${highlightColor})`,
            } as React.CSSProperties}
            headerStyle={{borderBottom: `1px solid ${profile?.highlightColor}44`}}
            title={<>
                <GeminiIcon size={24}/>
                <span>Task Assistant</span>
            </>}
            headerActions={<>
                <Trash2 size={18} className={styles.icon} onClick={chat.handleClearChat}/>
                <X size={24} className={styles.icon} onClick={() => switchRightPanelView('closeAll')}/>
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
                    placeholder={chat.isLoading ? 'Please wait for the AI agent`s  response...' : 'Do you want to change anything?'}
                    textareaRef={chat.textareaRef}
                    textareaStyle={{border: `1px solid ${profile?.highlightColor}44`}}
                />
            }
        >
            {(projectId && userId && chat.isHydrated)
                ? <KanbanMessages/>
                : <Loader variant="section"/>
            }
        </ChatShell>
    );
};

export default KanbanChat;
