import React, { useEffect, useMemo } from 'react';
import { Trash2, X } from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { Sender } from "../../types/aiChat";
import { HighlightColor, Theme, UserProfile } from "../../types/user";
import { DiagramConfig } from "../../types/projectAnalytics";
import { AnalyticActionExecutionContext, AnalyticChatAction } from "../../types/analyticChat";
import { RiskDraftPrompt, RiskTaskDraft } from "../../types/riskChat";
import { Task } from "../../types/task";
import { RiskReport } from "../../types/risk";
import { GeminiHistoryMessage } from "../../services/geminiClient";
import { getAnalyticsGeminiResponse, getAnalyticsGeminiVoiceResponse } from "../../services/analyticsAiService";
import { getRiskGeminiResponse } from "../../services/riskAiService";
import { buildAnalyticsChatContext } from "../../services/analyticsChatContext";
import { buildRiskChatContext } from "../../services/riskChatContext";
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
const RISK_CHAT_SCOPE = 'risk';

/** Risk-mode payload: when present the same panel answers with the risk assistant. */
export interface AnalyticChatRiskMode {
    report: RiskReport;
    tasks: Task[];
    members: UserProfile[];
    draftPrompt?: RiskDraftPrompt | null;
    onDraftConsumed?: () => void;
    /** Applies one validated draft's task mutations (Step 6). */
    onExecuteDraft?: (draft: RiskTaskDraft) => Promise<void>;
}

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
    /** Risks view active — switches context, history scope and draft handling. */
    risk?: AnalyticChatRiskMode;
}

const AnalyticChat = ({ diagrams, members, userId, onClose, hiddenDiagramIds = [], onExecuteAction, isOpen = true, risk }: AnalyticChatProps) => {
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
    const scope = risk ? RISK_CHAT_SCOPE : ANALYTICS_CHAT_SCOPE;
    const chatKey = projectId && userId ? `${projectId}_${userId}_${scope}` : null;

    const persistence = useMemo(() => {
        if (!projectId || !userId) return undefined;
        return {
            loadMessages: () => getAIChatMessages<AnalyticChatMessage>(projectId, userId, scope),
            saveMessages: (msgs: AnalyticChatMessage[]) => saveAIChatMessages<AnalyticChatMessage>(projectId, userId, msgs, scope),
            clearMessages: () => clearAIChatMessages(projectId, userId, scope),
        };
    }, [projectId, userId, scope]);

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
            if (risk) {
                // risk mode: snapshot + flagged-task context, draft mutations only
                const context = buildRiskChatContext({
                    project: selectedProject,
                    report: risk.report,
                    tasks: risk.tasks,
                    members: risk.members,
                });
                const { message, drafts, warning } = await getRiskGeminiResponse(displayText, context, buildGeminiHistory());
                addMessage({
                    role: Sender.model,
                    text: message,
                    hint: warning,
                    draftItems: drafts?.map(draft => ({ draft, status: 'pending' as const })),
                });
                return;
            }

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
        enableVoice: !risk, // no risk voice endpoint yet
        isOpen,
    });

    // Fix buttons drop a structured draft into the composer for review/editing.
    const draftNonce = risk?.draftPrompt?.nonce;
    useEffect(() => {
        if (draftNonce == null || !risk?.draftPrompt || !isOpen) return;
        chat.setInputText(risk.draftPrompt.text);
        risk.onDraftConsumed?.();
        // eslint-disable-next-line react-hooks/exhaustive-deps -- nonce-keyed one-shot
    }, [draftNonce]);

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
                <span>{risk ? "Risk Assistant" : "Analytics Assistant"}</span>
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
                    placeholder={chat.isLoading
                        ? 'Please wait for the AI agent`s  response...'
                        : risk ? 'Ask about risks or describe a fix...' : 'Ask about or edit diagrams...'}
                    textareaRef={chat.textareaRef}
                    textareaStyle={{border: `1px solid ${profile?.highlightColor}44`}}
                />
            }
        >
            {(projectId && userId && chat.isHydrated)
                ? <AnalyticMessages diagrams={diagrams} members={members} hiddenDiagramIds={hiddenDiagramIds} onExecuteAction={onExecuteAction} onExecuteDraft={risk?.onExecuteDraft}/>
                : <Loader variant="section"/>
            }
        </ChatShell>
    );
};

export default AnalyticChat;
