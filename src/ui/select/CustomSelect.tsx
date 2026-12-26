import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { formatOptionLabel } from "../../utils/formatOptionLabel";
import styles from "./CustomSelect.module.css";

interface CustomSelectProps<T extends string> {
    value: T,
    onChange: (value: T) => void,
    options: readonly T[],
    placeholder?: string,
    disabled?: boolean,
    labelOf?: (option: T) => string,
}

interface DropdownPosition {
    top: number,
    left: number,
    width: number,
}

const OPTION_HEIGHT = 36;
const DROPDOWN_MAX_HEIGHT = 300;
const DROPDOWN_GAP = 4;

const CustomSelect = <T extends string,>({ value, onChange, options, placeholder = "", disabled, labelOf }: CustomSelectProps<T>) => {
    const [isOpen, setIsOpen] = useState<boolean>(false);
    const [position, setPosition] = useState<DropdownPosition | null>(null);
    const rootRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const dropdownRef = useRef<HTMLUListElement>(null);

    const listOptions: readonly T[] = options.includes(value) ? options : [value, ...options];
    const labelFor = labelOf ?? formatOptionLabel;
    const selectedLabel = labelFor(value);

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
        const handleScrollOrResize = (event: Event) => {
            if (event.type === "scroll"
                && dropdownRef.current
                && event.target instanceof Node
                && dropdownRef.current.contains(event.target))
                return;
            setIsOpen(false);
        };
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
                <span className={`${styles.triggerText} ${selectedLabel ? "" : styles.triggerPlaceholder}`}>
                    {selectedLabel || placeholder}
                </span>
                <ChevronDown size={16} className={styles.chevron} aria-hidden="true" />
            </button>
            {isOpen && position && (
                <ul
                    ref={dropdownRef}
                    className={styles.dropdown}
                    role="listbox"
                    style={{ top: position.top, left: position.left, width: position.width }}
                >
                    {listOptions.map((option) => {
                        const label = labelFor(option);
                        return (
                            <li
                                key={option}
                                role="option"
                                aria-selected={option === value}
                                className={styles.option}
                                onClick={() => handleSelect(option)}
                            >
                                <span className={styles.optionLabel}>{label}</span>
                                {option === value && <Check size={16} className={styles.check} aria-hidden="true" />}
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
};

export default CustomSelect;
