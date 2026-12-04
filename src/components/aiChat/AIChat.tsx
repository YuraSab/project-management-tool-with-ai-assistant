import React, { useEffect, useRef, useState } from 'react';
import { Send, Trash2, X } from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { Sender } from "../../types/aiChat";
import { HighlightColor, Theme } from "../../types/user";
import { parseAIResponse } from "../../utils/parseAIActions";
import { switchRightPanelView } from "../../utils/panelManager";
import { useProjectUsers } from "../../hooks/project/useProjectUsers";
import { useTasks } from "../../hooks/task/useTasks";
import { getGeminiResponse } from "../../services/aiService";
import { useProjectControlStore } from "../../store/projectControlStore";
import { useProfileStore } from "../../store/profileStore";
import { useAIChatStore } from "../../store/aiChatStore";
import { GeminiIcon } from "../../ui";
import Messages from "./Messages";
import styles from './AIChat.module.css';

const AIChat = () => {
    const profile = useProfileStore((state) => state.profile);
    const selectedProject = useProjectControlStore((state) => state.selectedProject)
    const { messages, addMessage, clearChat } = useAIChatStore(useShallow((state) => ({
        messages: state.messages, addMessage: state.addMessage, clearChat: state.clearChat
    })));

    const {data: projectTasks} = useTasks(selectedProject?.id || '', profile?.uid || '');
    const {data: projectUsers} = useProjectUsers(selectedProject?.assignedMembers || []);

    const [inputValue, setInputValue] = useState('');
    const [isLoading, setIsLoading] = useState<boolean>(false);

    const messagesEndRef = useRef<HTMLDivElement>(null!);
    const textareaRef = useRef<HTMLTextAreaElement>(null!);
    const MAX_TEXTAREA_HEIGHT = 120;

    useEffect(() => {
            messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages]);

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

    const handleSend = async () => {
        if (!inputValue.trim() || !selectedProject || isLoading) return;

        const userText = inputValue;
        setInputValue('');
        if (textareaRef.current) {
            textareaRef.current.style.height = 'auto';
            textareaRef.current.style.overflowY = 'hidden';
        }
        setIsLoading(true);
        addMessage({ role: Sender.user, text: userText });

        try {
            const historyForGemini = messages
                .filter((m, index) => !(index === 0 && m.role === Sender.model))
                .map(m => ({
                    role: m.role,
                    parts: [{ text: m.text }]
                }));

            const context = {
                project: selectedProject,
                tasks: projectTasks || [],
                members: projectUsers || []
            };

            const aiRawResponse = await getGeminiResponse(userText, context, historyForGemini);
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
                text: "Sorry, an error occurred while accessing the service."
            });
        } finally {
            setIsLoading(false);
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
                    <Trash2 size={18} className={styles.icon} onClick={clearChat}/>
                    <X size={24} className={styles.icon} onClick={() => switchRightPanelView('closeAll')}/>
                </div>
            </div>
            <div className={styles.scrollArea}>
                <Messages/>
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
                    disabled={isLoading}
                />
                <button
                    className={styles.sendBtn}
                    onClick={handleSend}
                    style={{
                        backgroundColor: profile?.highlightColor,
                        opacity: (isLoading || !inputValue.trim()) ? 0.6 : 1
                    }}
                    disabled={isLoading || !inputValue.trim()}
                >
                    <Send size={20} color="#fff"/>
                </button>
            </div>
        </div>
    );
};

export default AIChat;