import React from 'react';
import type { ChangeEvent, KeyboardEvent, Ref } from 'react';
import { Mic, Send } from "lucide-react";
import styles from './AIChat.module.css';

interface ChatInputProps {
    value: string;
    onChange: (e: ChangeEvent<HTMLTextAreaElement>) => void;
    onKeyDown: (e: KeyboardEvent<HTMLTextAreaElement>) => void;
    onSend: () => void;
    onStartRecording: () => void;
    onSendVoice: () => void;
    isRecording: boolean;
    isLoading: boolean;
    isVoiceSupported: boolean;
    voiceEnabled?: boolean;   // -------- false hides the mic button entirely (default true) --------
    placeholder: string;
    textareaRef?: Ref<HTMLTextAreaElement>;
    textareaStyle?: React.CSSProperties;
}

const ChatInput = ({
    value,
    onChange,
    onKeyDown,
    onSend,
    onStartRecording,
    onSendVoice,
    isRecording,
    isLoading,
    isVoiceSupported,
    voiceEnabled = true,
    placeholder,
    textareaRef,
    textareaStyle,
}: ChatInputProps) => {
    return (
        <>
            <textarea
                ref={textareaRef}
                rows={1}
                placeholder={placeholder}
                value={value}
                onChange={onChange}
                onKeyDown={onKeyDown}
                className={styles.input}
                style={textareaStyle}
                disabled={isLoading || isRecording}
            />
            {isRecording 
                ? ( <button
                        type="button"
                        className={`${styles.micBtn} ${styles.micBtnRecording}`}
                        onClick={onSendVoice}
                        title="Stop recording and send voice message"
                        style={{ opacity: isLoading ? 0.6 : 1 }}
                        disabled={isLoading}
                    >
                        <Mic size={20}/>
                    </button>
                ) : value.trim() 
                    ? ( <button
                            type="button"
                            className={styles.sendBtn}
                            onClick={onSend}
                            title="Send message"
                            style={{ opacity: isLoading ? 0.6 : 1 }}
                            disabled={isLoading}
                        >
                            <Send size={20} color="#fff"/>
                        </button> 
                    ) : voiceEnabled ? ( <button
                            type="button"
                            className={styles.micBtn}
                            onClick={onStartRecording}
                            title={isVoiceSupported ? 'Record voice message' : 'Voice input is not supported in this browser'}
                            style={{ opacity: (isLoading || !isVoiceSupported) ? 0.6 : 1 }}
                            disabled={isLoading || !isVoiceSupported}
                        >
                            <Mic size={20}/>
                        </button> 
                    ) : null
            }
        </>
    );
};

export default ChatInput;
