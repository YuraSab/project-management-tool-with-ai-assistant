import React from 'react';
import type { ReactNode, Ref } from 'react';
import ChatTypingIndicator from './ChatTypingIndicator';
import styles from './AIChat.module.css';

interface ChatShellProps {
    className?: string;                     // -------- extra classes on the outer container --------
    style?: React.CSSProperties;            // -------- outer container styles --------
    headerStyle?: React.CSSProperties;      // -------- header styles --------
    title: ReactNode;                       // -------- Icon + label --------
    headerActions?: ReactNode;              // -------- buttons (clear, close, etc.) --------
    isLoading: boolean;         
    typingIcon?: ReactNode;
    scrollAnchorRef?: Ref<HTMLDivElement>;  // -------- end of the scroll area --------
    children?: ReactNode;                   // -------- content inside scroll area (usually the message list) --------
    inputArea?: ReactNode;                  // -------- content inside input (usually <ChatInput/>) --------
}

const ChatShell = ({
    className,
    style,
    headerStyle,
    title,
    headerActions,
    isLoading,
    typingIcon,
    scrollAnchorRef,
    children,
    inputArea,
}: ChatShellProps) => (
    <div className={`${styles.container} ${className ?? ''}`} style={style}>
        <div className={styles.header} style={headerStyle}>
            <div className={styles.title}>{title}</div>
            <div className={styles.actions}>{headerActions}</div>
        </div>
        <div className={`${styles.scrollArea} hideScrollbar`}>
            {children}
            <div ref={scrollAnchorRef}/>
        </div>
        {isLoading && <ChatTypingIndicator icon={typingIcon}/>}
        <div className={styles.inputArea}>{inputArea}</div>
    </div>
);

export default ChatShell;
