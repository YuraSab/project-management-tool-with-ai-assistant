import { KeyboardEvent } from "react";
import { Sparkles, X } from "lucide-react";
import styles from "./Hint.module.css";

interface HintProps {
    text: string,
    onClick: () => void,
    onClose: () => void,
    className?: string,
}

const Hint = ({ text, onClick, onClose, className = '' }: HintProps) => {
    const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onClick();
        }
    };

    return (
        <div
            className={`${styles.hint} ${className}`}
            onClick={onClick}
            onKeyDown={handleKeyDown}
            role="button"
            tabIndex={0}
        >
            <Sparkles size={16} className={styles.icon} />
            <span className={styles.text}>{text}</span>
            <button
                type="button"
                className={styles.close}
                aria-label="Dismiss hint"
                onClick={(e) => {
                    e.stopPropagation();
                    onClose();
                }}
            >
                <X size={14} strokeWidth={2.5} />
            </button>
        </div>
    );
};

export default Hint;
