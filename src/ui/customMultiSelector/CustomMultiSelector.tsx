import React from "react";
import { Check, Crosshair } from "lucide-react";
import { HighlightColor } from "../../types/user";
import { useProfileStore } from "../../store/profileStore";
import { getColorThemeVariables } from "../../utils/colorThemeSelector";
import styles from './CustomMultySelect.module.css';

interface CustomMultiSelectorProps {
    options: string[],
    selectedOptions: string[],
    onChange: (value: string) => void,
    icon?: React.ReactNode,
    formatLabel?: (value: string) => string,
    // Optional "locate" action shown on selected rows (e.g. jump to card on board)
    onLocate?: (value: string) => void,
}

const CustomMultiSelector = ({ options, selectedOptions, onChange, icon, formatLabel, onLocate }: CustomMultiSelectorProps) => {
    const profile = useProfileStore((state) => state.profile);
    const highlightColor = profile?.highlightColor ?? HighlightColor.Purple;

    return (
        <div
            className={`${styles.block} hideScrollbar`}
            style={getColorThemeVariables(highlightColor)}
        >
            {options && options.map((o) => (
                <div
                    className={styles.row}
                    onClick={() => onChange(o)}
                    key={o}
                >
                    <div className={styles.user}>
                        <h3>{formatLabel ? formatLabel(o) : o}</h3>
                    </div>
                    <div className={styles.optionIcon}>
                        {onLocate && selectedOptions?.includes(o) && (
                            <button
                                type="button"
                                className={styles.locateButton}
                                title="Show on board"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onLocate(o);
                                }}
                            >
                                <Crosshair size={14}/>
                            </button>
                        )}
                        {selectedOptions?.includes(o) && (
                            icon ?? <Check size={16} color={'green'}/>
                        )}
                    </div>
                </div>
            ))}
        </div>
    );
};

export default CustomMultiSelector;
