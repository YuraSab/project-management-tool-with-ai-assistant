import React, { useEffect, useRef, useState } from 'react';
import { Mic, Send, Trash2, X } from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { Sender } from "../../types/aiChat";
import { HighlightColor, Theme } from "../../types/user";
import { parseAIResponse } from "../../utils/parseAIActions";
import { switchRightPanelView } from "../../utils/panelManager";
import { useProjectUsers } from "../../hooks/project/useProjectUsers";
import { useTasks } from "../../hooks/task/useTasks";
import { getGeminiResponse, getGeminiVoiceResponse, GeminiHistoryMessage, GeminiRequestContext } from "../../services/aiService";
import { useVoiceRecording } from "../../hooks/aiChat/useVoiceRecording";
import { useProjectControlStore } from "../../store/projectControlStore";
import { useProfileStore } from "../../store/profileStore";
import { INITIAL_MESSAGE, useAIChatStore } from "../../store/aiChatStore";
import { GeminiIcon } from "../../ui";
import { clearAIChatMessages, getAIChatMessages, saveAIChatMessages } from '../../services/aiChatService';
import { toast } from '../../utils/toaster';
import Messages from "./Messages";
import styles from './AIChat.module.css';
import Loader from '../loader/Loader';

const MAX_TEXTAREA_HEIGHT = 120;
const VOICE_MESSAGE_LABEL = '🎤 Voice message';

const getMicrophoneErrorMessage = (error: unknown): string => {
    const name = error instanceof DOMException
        ? error.name
        : (error as { name?: string } | null)?.name;

    switch (name) {
        case 'NotAllowedError':
        case 'PermissionDeniedError':
            return 'Microphone access was denied. Please allow microphone permissions and try again.';
        case 'NotFoundError':
        case 'DevicesNotFoundError':
            return 'No microphone was found. Please connect a microphone and try again.';
        case 'NotReadableError':
        case 'TrackStartError':
            return 'The microphone is already in use by another application.';
        case 'OverconstrainedError':
            return 'No compatible microphone was found.';
        default:
            return 'Could not start voice recording. Please try again.';
    }
};

const getAIErrorMessage = (error: unknown): string => {
    const status = (error as { status?: number } | null)?.status;
    if (status === 429) {
        return 'The AI service is rate-limited right now. Please wait a moment and try again.';
    }
    return 'Sorry, an error occurred while accessing the service.';
};

const AIChat = () => {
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
    const isHydrated = Boolean(chatKey && hydratedKey === chatKey);

    const {data: projectTasks} = useTasks(projectId || '', userId || '');
    const {data: projectUsers} = useProjectUsers(selectedProject?.assignedMembers || []);

    const [inputValue, setInputValue] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const { isSupported: isVoiceSupported, isRecording, startRecording, stopRecording, cancelRecording } = useVoiceRecording();
    const isSendingVoiceRef = useRef(false);

    const messagesEndRef = useRef<HTMLDivElement>(null!);
    const textareaRef = useRef<HTMLTextAreaElement>(null!);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages]);

    // ======== CANCEL RECORDING WITH ESCAPE ========
    useEffect(() => {
        if (!isRecording) return;

        const handleEscape = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                cancelRecording();
            }
        };

        window.addEventListener('keydown', handleEscape);
        return () => window.removeEventListener('keydown', handleEscape);
    }, [isRecording, cancelRecording]);

    // ======== MESSAGE LOADING (INITIAL & CONTINUOUS) ========
    useEffect(() => {
        if (!projectId || !userId) return;
        if (hydratedKey === chatKey) return;

        let isCanceled = false;

        (async () => {
            try {
                const savedMessages = await getAIChatMessages(projectId, userId);
                if (isCanceled) return;
                if (savedMessages && savedMessages.length > 0) {
                    setMessages(savedMessages);
                } else {
                    setMessages([INITIAL_MESSAGE]);
                }
                setHydratedKey(chatKey);
            } catch (error) {
                if (isCanceled) return;
                console.error("Failed to load AI chat history:", error);
                toast.error("Failed to load messages");
                
                setMessages([INITIAL_MESSAGE]);
                setHydratedKey(chatKey);
            }
        })();
        
        // -------- AFTER UNMOUNTING CANCELLING REQUEST --------
        return () => {
            isCanceled = true; 
        }
    }, [projectId, userId, chatKey, hydratedKey, setHydratedKey, setMessages]);

    // ======== UPDATE MESSAGE DB ON LOCAL UPDATE ========
    useEffect(() => {
        if (!projectId || !userId || !isHydrated) return;

        saveAIChatMessages(projectId, userId, messages)
            .catch((error) => {
                console.error("Failed to save AI chat messages:", error);
                toast.error("Failed sending message");
            });
    }, [projectId, userId, setMessages, isHydrated]);

    const adjustTextareaHeight = () => {
        const textarea = textareaRef.current;
        if (!textarea) return;
        textarea.style.height = 'auto';
        const isScrollable = textarea.scrollHeight > MAX_TEXTAREA_HEIGHT;
        textarea.style.height = `${Math.min(textarea.scrollHeight, MAX_TEXTAREA_HEIGHT)}px`;
        textarea.style.overflowY = isScrollable ? 'auto' : 'hidden';
    };

    const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        setInputValue(e.target.value);
        adjustTextareaHeight();
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey) {
            e.preventDefault();
            handleSend();
            return;
        }
        if (e.key === 'Tab') {
            e.preventDefault();
            const el = e.currentTarget;
            const { selectionStart, selectionEnd, value } = el;
            const newValue = value.slice(0, selectionStart) + '\n' + value.slice(selectionEnd);
            setInputValue(newValue);
            requestAnimationFrame(() => {
                el.selectionStart = el.selectionEnd = selectionStart + 1;
                adjustTextareaHeight();
            });
        }
    };

    const handleClearChat = async () => {
        clearChat();

        if (!projectId || !userId) return;

        try {
            await clearAIChatMessages(projectId, userId);
        } catch(error) {
            console.error("Failed to clear AI chat in Firestore:", error);
            toast.error("Failed clear chat");
        }
    }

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

    const requestAIReply = async (
        displayText: string,
        request: (context: GeminiRequestContext, history: GeminiHistoryMessage[]) => Promise<string>
    ) => {
        if (!selectedProject || isLoading) return;

        setIsLoading(true);
        addMessage({ role: Sender.user, text: displayText });

        try {
            const aiRawResponse = await request(buildGeminiContext(), buildGeminiHistory());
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
        } finally {
            setIsLoading(false);
        }
    };

    const handleSend = async () => {
        const userText = inputValue;
        if (!userText.trim() || !selectedProject || isLoading) return;

        setInputValue('');
        if (textareaRef.current) {
            textareaRef.current.style.height = 'auto';
            textareaRef.current.style.overflowY = 'hidden';
        }

        await requestAIReply(userText, (context, history) => getGeminiResponse(userText, context, history));
    };

    const handleStartRecording = async () => {
        if (isLoading || isRecording) return;
        try {
            await startRecording();
        } catch (error) {
            console.error("Microphone Error:", error);
            toast.error(getMicrophoneErrorMessage(error));
        }
    };

    const handleSendVoice = async () => {
        if (!isRecording || isLoading || isSendingVoiceRef.current) return;

        isSendingVoiceRef.current = true;
        try {
            const audio = await stopRecording();
            // Ultra-short/empty recordings are treated as accidental clicks:
            // discard silently without calling Gemini or showing an error.
            if (!audio) return;

            await requestAIReply(VOICE_MESSAGE_LABEL, (context, history) =>
                getGeminiVoiceResponse(audio, context, history)
            );
        } finally {
            isSendingVoiceRef.current = false;
        }
    };

    const highlightColor = profile?.highlightColor ?? HighlightColor.Purple;

    return (
        <div
            className={styles.container}
            style={{
                 backgroundColor: profile?.theme === Theme.Black ? '#1e1e1e' : '#ffffff',
                 '--local-color': `var(--color-${highlightColor})`,
            } as React.CSSProperties}
        >
            <div className={styles.header} style={{borderBottom: `1px solid ${profile?.highlightColor}44`}}>
                <div className={styles.title}>
                    <GeminiIcon size={24}/>
                    <span>Gemini Assistant</span>
                </div>
                <div className={styles.actions}>
                    <Trash2 size={18} className={styles.icon} onClick={handleClearChat}/>
                    <X size={24} className={styles.icon} onClick={() => switchRightPanelView('closeAll')}/>
                </div>
            </div>
            <div className={styles.scrollArea}>
                {(projectId && userId && isHydrated) 
                    ? <Messages/>
                    : <Loader variant="section"/>
                }
                
                <div ref={messagesEndRef}/>
            </div>
            {isLoading && (
                <div className={styles.aiTypingBlock}>
                    <GeminiIcon size={28}/>
                    <div className={styles.aiTyping}>
                        <div></div>
                        <div></div>
                        <div></div>
                    </div>
                </div>
            )}
            <div className={styles.inputArea}>
                <textarea
                    ref={textareaRef}
                    rows={1}
                    placeholder={isLoading ? 'Please wait for the AI agent`s  response...' : 'Do you want to change anything?'}
                    value={inputValue}
                    onChange={handleInput}
                    onKeyDown={handleKeyDown}
                    className={styles.input}
                    style={{border: `1px solid ${profile?.highlightColor}44`}}
                    disabled={isLoading || isRecording}
                />
                {isRecording ? (
                    <button
                        type="button"
                        className={`${styles.micBtn} ${styles.micBtnRecording}`}
                        onClick={handleSendVoice}
                        title="Stop recording and send voice message"
                        style={{ opacity: isLoading ? 0.6 : 1 }}
                        disabled={isLoading}
                    >
                        <Mic size={20}/>
                    </button>
                ) : inputValue.trim() ? (
                    <button
                        type="button"
                        className={styles.sendBtn}
                        onClick={handleSend}
                        title="Send message"
                        style={{ opacity: isLoading ? 0.6 : 1 }}
                        disabled={isLoading}
                    >
                        <Send size={20} color="#fff"/>
                    </button>
                ) : (
                    <button
                        type="button"
                        className={styles.micBtn}
                        onClick={handleStartRecording}
                        title={isVoiceSupported ? 'Record voice message' : 'Voice input is not supported in this browser'}
                        style={{ opacity: (isLoading || !isVoiceSupported) ? 0.6 : 1 }}
                        disabled={isLoading || !isVoiceSupported}
                    >
                        <Mic size={20}/>
                    </button>
                )}
            </div>
        </div>
    );
};

export default AIChat;