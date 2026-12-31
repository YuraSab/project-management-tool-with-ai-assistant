import { CSSProperties } from "react";
import { X } from "lucide-react";
import { RiskFilterPrefs, RiskSeverity } from "../../types/risk";
import { HighlightColor, Theme } from "../../types/user";
import { useProfileStore } from "../../store/profileStore";
import panelStyles from "./DiagramsPanel.module.css";
import cardStyles from "./RiskThresholdsPanel.module.css";
import styles from "./RiskFilterPanel.module.css";

interface RiskFilterPanelProps {
    filters: RiskFilterPrefs;
    onSeverityToggle: (severity: RiskSeverity) => void;
    onShowEmptyMetricsChange: (value: boolean) => void;
    onReset: () => void;
    onClose: () => void;
}

const SEVERITY_META: { severity: RiskSeverity; label: string; hint: string }[] = [
    { severity: "critical", label: "Critical", hint: "Hide the Critical section" },
    { severity: "warning", label: "Warning", hint: "Hide the Warning section" },
    { severity: "info", label: "Info", hint: "Hide the Info section" },
];

const RiskFilterPanel = ({ filters, onSeverityToggle, onShowEmptyMetricsChange, onReset, onClose }: RiskFilterPanelProps) => {
    const profile = useProfileStore((state) => state.profile);
    // Same surface as DiagramsPanel/Risk rules so switching panels has no visual jump.
    const panelStyle = {
        "--accent": `var(--color-${profile?.highlightColor ?? HighlightColor.Purple})`,
        backgroundColor: profile?.theme === Theme.Black ? "#1e1e1e" : "#ffffff",
    } as CSSProperties;

    const hiddenSet = new Set(filters.hiddenSeverities);
    const visibleCount = SEVERITY_META.length - filters.hiddenSeverities.length;

    return (
        <>
            <div className={panelStyles.backdrop} onClick={onClose} />
            <aside className={panelStyles.panel} style={panelStyle} role="dialog" aria-label="Risk filters">
                <header className={panelStyles.header}>
                    <h3 className={panelStyles.title}>Risk filters</h3>
                    <button type="button" className={panelStyles.closeButton} onClick={onClose} aria-label="Close risk filters panel">
                        <X size={18} />
                    </button>
                </header>
                <ul className={panelStyles.list}>
                    {SEVERITY_META.map(({ severity, label, hint }) => {
                        const visible = !hiddenSet.has(severity);
                        // last visible severity can't be switched off — avoids an empty view
                        const locked = visible && visibleCount <= 1;
                        return (
                            <li key={severity} className={`${cardStyles.ruleCard} ${visible ? "" : cardStyles.ruleCardDisabled}`}>
                                <div className={cardStyles.ruleHead}>
                                    <div className={cardStyles.ruleText}>
                                        <span className={cardStyles.ruleLabel}>
                                            <span className={cardStyles.severityDot} data-severity={severity} aria-hidden="true" />
                                            {label}
                                        </span>
                                        <span className={cardStyles.ruleHint}>{hint}</span>
                                    </div>
                                    <button
                                        type="button"
                                        role="switch"
                                        aria-checked={visible}
                                        aria-label={`${label} section visible`}
                                        className={`${cardStyles.toggle} ${visible ? cardStyles.toggleOn : ""}`}
                                        disabled={locked}
                                        onClick={() => onSeverityToggle(severity)}
                                    >
                                        <span className={cardStyles.toggleKnob} />
                                    </button>
                                </div>
                            </li>
                        );
                    })}
                    <li className={styles.groupLabel}>Display</li>
                    <li className={cardStyles.ruleCard}>
                        <div className={cardStyles.ruleHead}>
                            <div className={cardStyles.ruleText}>
                                <span className={cardStyles.ruleLabel}>Show empty metrics</span>
                                <span className={cardStyles.ruleHint}>Hide severity groups and rows with zero affected items</span>
                            </div>
                            <button
                                type="button"
                                role="switch"
                                aria-checked={filters.showEmptyMetrics}
                                aria-label="Show empty metrics"
                                className={`${cardStyles.toggle} ${filters.showEmptyMetrics ? cardStyles.toggleOn : ""}`}
                                onClick={() => onShowEmptyMetricsChange(!filters.showEmptyMetrics)}
                            >
                                <span className={cardStyles.toggleKnob} />
                            </button>
                        </div>
                    </li>
                    <li>
                        <button type="button" className={styles.resetButton} onClick={onReset}>
                            Reset to defaults
                        </button>
                    </li>
                </ul>
            </aside>
        </>
    );
};

export default RiskFilterPanel;
