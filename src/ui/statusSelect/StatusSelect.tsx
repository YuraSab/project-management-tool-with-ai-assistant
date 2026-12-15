import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import StatusText, { StatusType } from "../statusText/StatusText";
import styles from "./StatusSelect.module.css";

interface StatusSelectProps<T extends StatusType> {
    name: string,
    value: T,
    onChange: (value: T) => void,
    options: readonly T[],
    disabled?: boolean,
}

interface DropdownPosition {
    top: number,
    left: number,
    width: number,
}

const OPTION_HEIGHT = 36;
const DROPDOWN_MAX_HEIGHT = 220;
const DROPDOWN_GAP = 4;

const StatusSelect = <T extends StatusType,>({ value, onChange, options, disabled }: StatusSelectProps<T>) => {
    const [isOpen, setIsOpen] = useState<boolean>(false);
    const [position, setPosition] = useState<DropdownPosition | null>(null);
    const rootRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);

    const listOptions: readonly T[] = options.includes(value) ? options : [value, ...options];

    const handleToggle = () => {
        if (disabled) return;
        if (!isOpen && triggerRef.current) {
            const rect = triggerRef.current.getBoundingClientRect();
            const estimatedHeight = Math.min(listOptions.length * OPTION_HEIGHT + 8, DROPDOWN_MAX_HEIGHT);
            const openUpward = rect.bottom + DROPDOWN_GAP + estimatedHeight > window.innerHeight
                && rect.top - DROPDOWN_GAP - estimatedHeight > 0;
            setPosition({
                top: openUpward ? rect.top - DROPDOWN_GAP - estimatedHeight : rect.bottom + DROPDOWN_GAP,
                left: rect.left,
                width: rect.width,
            });
        }
        setIsOpen((prev) => !prev);
    };

    const handleSelect = (option: T) => {
        onChange(option);
        setIsOpen(false);
    };

    useEffect(() => {
        if (!isOpen) return;
        const handlePointerDown = (event: MouseEvent) => {
            if (rootRef.current && !rootRef.current.contains(event.target as Node))
                setIsOpen(false);
        };
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") setIsOpen(false);
        };
        const handleScrollOrResize = () => setIsOpen(false);
        document.addEventListener("mousedown", handlePointerDown);
        document.addEventListener("keydown", handleKeyDown);
        window.addEventListener("resize", handleScrollOrResize);
        window.addEventListener("scroll", handleScrollOrResize, true);
        return () => {
            document.removeEventListener("mousedown", handlePointerDown);
            document.removeEventListener("keydown", handleKeyDown);
            window.removeEventListener("resize", handleScrollOrResize);
            window.removeEventListener("scroll", handleScrollOrResize, true);
        };
    }, [isOpen]);

    return (
        <div className={styles.wrapper} ref={rootRef}>
            <button
                type="button"
                ref={triggerRef}
                className={`${styles.trigger} ${isOpen ? styles.triggerOpen : ""}`}
                onClick={handleToggle}
                disabled={disabled}
                aria-haspopup="listbox"
                aria-expanded={isOpen}
            >
                <StatusText status={value} />
                <ChevronDown size={16} className={styles.chevron} aria-hidden="true" />
            </button>
            {isOpen && position && (
                <ul
                    className={styles.dropdown}
                    role="listbox"
                    style={{ top: position.top, left: position.left, width: position.width }}
                >
                    {listOptions.map((option) => (
                        <li
                            key={option}
                            role="option"
                            aria-selected={option === value}
                            className={styles.option}
                            onClick={() => handleSelect(option)}
                        >
                            <StatusText status={option} />
                            {option === value && <Check size={16} className={styles.check} aria-hidden="true" />}
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
};

export default StatusSelect;
