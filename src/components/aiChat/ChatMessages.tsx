import type { ReactNode } from 'react';
import { Sender } from "../../types/aiChat";
import styles from "./AIChat.module.css";

export interface ChatMessageLike {
    id: string;
    role: Sender;
    text: string;
}

interface ChatMessagesProps<TMessage extends ChatMessageLike> {
    messages: TMessage[];
    /** Renders the avatar for a message (user vs. assistant). */
    renderAvatar: (message: TMessage) => ReactNode;
    /** Optional extra content rendered under the bubble (cards, previews, etc.). */
    renderMessageContent?: (message: TMessage) => ReactNode;
}

const ChatMessages = <TMessage extends ChatMessageLike>({
    messages,
    renderAvatar,
    renderMessageContent,
}: ChatMessagesProps<TMessage>) => (
    <div className={`${styles.messagesList} hideScrollbar`}>
        {messages.map((m) => (
            <div key={m.id} className={`${styles.messageWrapper} ${m.role === Sender.user ? styles.userWrapper : styles.aiWrapper}`}>
                <div className={styles.avatar}>
                    {renderAvatar(m)}
                </div>
                <div className={styles.messageContent}>
                    <div className={styles.messageBubble}>{m.text}</div>
                    {renderMessageContent?.(m)}
                </div>
            </div>
        ))}
    </div>
);

export default ChatMessages;
