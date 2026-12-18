import { Title } from "../../ui";
import styles from "./DiagramSettingsModal.module.css";

interface ChipGroupProps<T extends string> {
    label: string;
    options: readonly T[];
    selected: T[];
    fallback?: readonly T[];
    labelOf: (value: T) => string;
    onToggle: (value: T) => void;
}

const ChipGroup = <T extends string>({ label, options, selected, fallback, labelOf, onToggle }: ChipGroupProps<T>) => {
    const effective = selected.length > 0 ? selected : [...(fallback ?? [])];
    return (
        <div className={styles.field}>
            <Title text={label} />
            <div className={styles.chips}>
                {options.map(option => {
                    const active = effective.includes(option);
                    return (
                        <button
                            key={option}
                            type="button"
                            className={`${styles.chip} ${active ? styles.chipActive : ""}`}
                            aria-pressed={active}
                            onClick={() => onToggle(option)}
                        >
                            {labelOf(option)}
                        </button>
                    );
                })}
            </div>
        </div>
    );
};

export default ChipGroup;
