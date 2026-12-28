import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, KeyboardEvent, RefObject } from 'react';
import { toast } from '../../utils/toaster';
import { useVoiceRecording } from './useVoiceRecording';
import type { RecordedVoiceAudio } from './useVoiceRecording';

export const MAX_TEXTAREA_HEIGHT = 120;
export const DEFAULT_VOICE_MESSAGE_LABEL = '🎤 Voice message';

export const getMicrophoneErrorMessage = (error: unknown): string => {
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

export const getAIErrorMessage = (error: unknown): string => {
    const status = (error as { status?: number } | null)?.status;
    if (status === 429) {
        return 'The AI service is rate-limited right now. Please wait a moment and try again.';
    }
    return 'Sorry, an error occurred while accessing the service.';
};

export interface AiChatPersistence<TMessage> {
    loadMessages: () => Promise<TMessage[] | null>;
    saveMessages: (messages: TMessage[]) => Promise<void>;
    clearMessages: () => Promise<void>;
}

export interface AiChatStoreSlice<TMessage> {
    messages: TMessage[];
    setMessages: (messages: TMessage[]) => void;
    addMessage: (message: Omit<TMessage, 'id' | 'timestamp'>) => void;
    clearChat: () => void;
    hydratedKey: string | null;
    setHydratedKey: (key: string | null) => void;
}

export interface UseAiChatControllerOptions<TMessage> {
    chatKey: string | null;                             // -------- current chat scope (e.g. `${projectId}_${userId}`) --------
    store: AiChatStoreSlice<TMessage>;
    initialMessage: TMessage;
    persistence?: AiChatPersistence<TMessage>;          // -------- Optional persistence adapter (e.g. Firestore). When omitted, history is session-only. --------
    canSubmit: boolean;
    onSubmit: (displayText: string, audio: RecordedVoiceAudio | null) => Promise<void>;
    voiceMessageLabel?: string;                         // -------- Label stored as the user message text for voice submissions --------
    enableVoice?: boolean;                              // -------- set false for chats without a voice endpoint (default true) --------
}

export interface AiChatController {
    inputValue: string;
    isLoading: boolean;
    isRecording: boolean;
    isVoiceSupported: boolean;
    isHydrated: boolean;
    messagesEndRef: RefObject<HTMLDivElement>;
    textareaRef: RefObject<HTMLTextAreaElement>;
    handleInput: (e: ChangeEvent<HTMLTextAreaElement>) => void;
    handleKeyDown: (e: KeyboardEvent<HTMLTextAreaElement>) => void;
    handleSend: () => Promise<void>;
    handleStartRecording: () => Promise<void>;
    handleSendVoice: () => Promise<void>;
    handleClearChat: () => Promise<void>;
}

export const useAiChatController = <TMessage>(
    options: UseAiChatControllerOptions<TMessage>
): AiChatController => {
    const optionsRef = useRef(options);
    optionsRef.current = options;

    const [inputValue, setInputValue] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const { isSupported: isVoiceSupported, isRecording, startRecording, stopRecording, cancelRecording } = useVoiceRecording();
    const isSendingVoiceRef = useRef(false);

    const messagesEndRef = useRef<HTMLDivElement>(null!);
    const textareaRef = useRef<HTMLTextAreaElement>(null!);

    const { chatKey, store, canSubmit, onSubmit, enableVoice = true } = options;
    const { messages, hydratedKey } = store;
    const isHydrated = Boolean(chatKey && hydratedKey === chatKey);

    // First non-empty render jumps instantly (panel just opened / history hydrated);
    // later updates animate smoothly. rAF waits for the freshly mounted layout.
    const didInitialScrollRef = useRef(false);
    useEffect(() => {
        if (messages.length === 0) return;
        const behavior = didInitialScrollRef.current ? "smooth" : "auto";
        didInitialScrollRef.current = true;
        const frame = requestAnimationFrame(() => {
            messagesEndRef.current?.scrollIntoView({ behavior });
        });
        return () => cancelAnimationFrame(frame);
    }, [messages]);

    // ======== CANCEL RECORDING WITH ESCAPE ========
    useEffect(() => {
        if (!isRecording) return;

        const handleEscape = (e: globalThis.KeyboardEvent) => {
            if (e.key === 'Escape') {
                cancelRecording();
            }
        };

        window.addEventListener('keydown', handleEscape);
        return () => window.removeEventListener('keydown', handleEscape);
    }, [isRecording, cancelRecording]);

    // ======== MESSAGE LOADING (INITIAL & CONTINUOUS) ========
    useEffect(() => {
        const { store: latestStore, initialMessage: latestInitial, persistence: latestPersistence } = optionsRef.current;
        if (!chatKey || !latestPersistence) return;
        if (hydratedKey === chatKey) return;

        let isCanceled = false;

        (async () => {
            try {
                const savedMessages = await latestPersistence.loadMessages();
                if (isCanceled) return;
                if (savedMessages && savedMessages.length > 0) {
                    latestStore.setMessages(savedMessages);
                } else {
                    latestStore.setMessages([latestInitial]);
                }
                latestStore.setHydratedKey(chatKey);
            } catch (error) {
                if (isCanceled) return;
                console.error("Failed to load AI chat history:", error);
                toast.error("Failed to load messages");

                latestStore.setMessages([latestInitial]);
                latestStore.setHydratedKey(chatKey);
            }
        })();

        // -------- AFTER UNMOUNTING CANCELLING REQUEST --------
        return () => {
            isCanceled = true;
        }
    }, [chatKey, hydratedKey]);

    // ======== UPDATE MESSAGE DB ON LOCAL UPDATE ========
    useEffect(() => {
        const { store: latestStore, persistence: latestPersistence } = optionsRef.current;
        if (!chatKey || !isHydrated || !latestPersistence) return;

        latestPersistence
            .saveMessages(latestStore.messages)
            .catch((error) => {
                console.error("Failed to save AI chat messages:", error);
                toast.error("Failed sending message");
            });
    }, [chatKey, isHydrated]);

    const adjustTextareaHeight = () => {
        const textarea = textareaRef.current;
        if (!textarea) return;
        textarea.style.height = 'auto';
        const isScrollable = textarea.scrollHeight > MAX_TEXTAREA_HEIGHT;
        textarea.style.height = `${Math.min(textarea.scrollHeight, MAX_TEXTAREA_HEIGHT)}px`;
        textarea.style.overflowY = isScrollable ? 'auto' : 'hidden';
    };

    const handleInput = (e: ChangeEvent<HTMLTextAreaElement>) => {
        setInputValue(e.target.value);
        adjustTextareaHeight();
    };

    const submitMessage = async (displayText: string, audio: RecordedVoiceAudio | null) => {
        if (!canSubmit || isLoading) return;

        setIsLoading(true);
        try {
            await onSubmit(displayText, audio);
        } catch (error) {
            console.error("AI chat submit error:", error);
        } finally {
            setIsLoading(false);
        }
    };

    const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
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

    const handleSend = async () => {
        const userText = inputValue;
        if (!userText.trim() || !canSubmit || isLoading) return;

        setInputValue('');
        if (textareaRef.current) {
            textareaRef.current.style.height = 'auto';
            textareaRef.current.style.overflowY = 'hidden';
        }

        await submitMessage(userText, null);
    };

    const handleClearChat = async () => {
        const { persistence: latestPersistence } = optionsRef.current;
        store.clearChat();

        if (!chatKey || !latestPersistence) return;

        try {
            await latestPersistence.clearMessages();
        } catch (error) {
            console.error("Failed to clear AI chat in Firestore:", error);
            toast.error("Failed clear chat");
        }
    };

    const handleStartRecording = async () => {
        if (!enableVoice || isLoading || isRecording) return;
        try {
            await startRecording();
        } catch (error) {
            console.error("Microphone Error:", error);
            toast.error(getMicrophoneErrorMessage(error));
        }
    };

    const handleSendVoice = async () => {
        if (!enableVoice || !isRecording || isLoading || isSendingVoiceRef.current) return;

        isSendingVoiceRef.current = true;
        try {
            const audio = await stopRecording();
            // Ultra-short/empty recordings are treated as accidental clicks:
            // discard silently without calling Gemini or showing an error.
            if (!audio) return;

            const label = options.voiceMessageLabel ?? DEFAULT_VOICE_MESSAGE_LABEL;
            await submitMessage(label, audio);
        } finally {
            isSendingVoiceRef.current = false;
        }
    };

    return {
        inputValue,
        isLoading,
        isRecording,
        isVoiceSupported: enableVoice ? isVoiceSupported : false,
        isHydrated,
        messagesEndRef,
        textareaRef,
        handleInput,
        handleKeyDown,
        handleSend,
        handleStartRecording,
        handleSendVoice,
        handleClearChat,
    };
};

export default useAiChatController;
