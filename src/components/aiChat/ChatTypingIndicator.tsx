import type { ReactNode } from 'react';
import styles from './AIChat.module.css';

interface ChatTypingIndicatorProps {
    icon?: ReactNode;   // -------- Optional leading icon (e.g. the assistant avatar) --------
}

const ChatTypingIndicator = ({ icon }: ChatTypingIndicatorProps) => (
    <div className={styles.aiTypingBlock}>
        {icon}
        <div className={styles.aiTyping}>
            <div></div>
            <div></div>
            <div></div>
        </div>
    </div>
);

export default ChatTypingIndicator;
