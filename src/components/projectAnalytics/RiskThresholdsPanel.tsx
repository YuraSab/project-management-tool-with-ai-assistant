import { CSSProperties } from "react";
import { X } from "lucide-react";
import { RiskCategory, RiskRuleConfig, RiskSeverity, RiskThresholds } from "../../types/risk";
import { HighlightColor, Theme } from "../../types/user";
import { useProfileStore } from "../../store/profileStore";
import { CustomButton } from "../../ui";
import panelStyles from "./DiagramsPanel.module.css";
import styles from "./RiskThresholdsPanel.module.css";

interface RiskThresholdsPanelProps {
    thresholds: RiskThresholds;
    onChange: (category: RiskCategory, patch: Partial<RiskRuleConfig>) => void;
    onReset: () => void;
    onClose: () => void;
}

// Hints must mirror the comparison in riskAnalyzer.ts; `limit` semantics live there too.
// `input: false` for rules whose limit is a fixed trigger count — only grace/stale
// days, workload limits, and share percentages get a custom threshold.
const RULE_META: Record<RiskCategory, { label: string; hint: string; severity: RiskSeverity; min: number; max: number; step: number; unit?: string; input: boolean }> = {
    overdue_tasks: { label: "Overdue grace", hint: "Flag tasks past deadline by", severity: "critical", min: 0, max: 90, step: 1, unit: "days", input: true },
    unassigned_tasks: { label: "Unassigned tasks", hint: "Flag when any active task has no assignee", severity: "warning", min: 1, max: 50, step: 1, input: false },
    blocked_tasks: { label: "Blocked tasks", hint: "Flag tasks waiting on an unfinished blocker", severity: "warning", min: 1, max: 20, step: 1, input: false },
    overloaded_members: { label: "Member workload", hint: "Flag members with more than", severity: "warning", min: 1, max: 50, step: 1, unit: "tasks", input: true },
    high_priority_share: { label: "High-priority share", hint: "Flag when high-priority tasks exceed", severity: "warning", min: 1, max: 100, step: 5, unit: "%", input: true },
    missing_deadlines: { label: "Missing deadlines", hint: "Flag when tasks without deadline exceed", severity: "info", min: 0, max: 100, step: 5, unit: "%", input: true },
    idle_members: { label: "Idle members", hint: "Flag when any member has no active tasks", severity: "info", min: 1, max: 50, step: 1, input: false },
    stale_tasks: { label: "Stale activity", hint: "Flag active tasks not updated for", severity: "info", min: 1, max: 365, step: 1, unit: "days", input: true },
};

const RiskThresholdsPanel = ({ thresholds, onChange, onReset, onClose }: RiskThresholdsPanelProps) => {
    const profile = useProfileStore((state) => state.profile);
    // Same surface as DiagramsPanel/AnalyticChat so switching panels has no visual jump.
    const panelStyle = {
        "--accent": `var(--color-${profile?.highlightColor ?? HighlightColor.Purple})`,
        backgroundColor: profile?.theme === Theme.Black ? "#1e1e1e" : "#ffffff",
    } as CSSProperties;

    const categories = Object.keys(RULE_META) as RiskCategory[];

    return (
        <>
            <div className={panelStyles.backdrop} onClick={onClose} />
            <aside className={panelStyles.panel} style={panelStyle} role="dialog" aria-label="Risk rules and thresholds">
                <header className={panelStyles.header}>
                    <h3 className={panelStyles.title}>Risk rules</h3>
                    <button type="button" className={panelStyles.closeButton} onClick={onClose} aria-label="Close risk rules panel">
                        <X size={18} />
                    </button>
                </header>
                <ul className={panelStyles.list}>
                    {categories.map(category => {
                        const cfg = thresholds[category];
                        const meta = RULE_META[category];
                        return (
                            <li key={category} className={`${styles.ruleCard} ${cfg.enabled ? "" : styles.ruleCardDisabled}`}>
                                <div className={styles.ruleHead}>
                                    <div className={styles.ruleText}>
                                        <span className={styles.ruleLabel}>
                                            <span className={styles.severityDot} data-severity={meta.severity} aria-hidden="true" />
                                            {meta.label}
                                        </span>
                                        <span className={styles.ruleHint}>{meta.hint}</span>
                                    </div>
                                    <button
                                        type="button"
                                        role="switch"
                                        aria-checked={cfg.enabled}
                                        aria-label={`${meta.label} enabled`}
                                        className={`${styles.toggle} ${cfg.enabled ? styles.toggleOn : ""}`}
                                        onClick={() => onChange(category, { enabled: !cfg.enabled })}
                                    >
                                        <span className={styles.toggleKnob} />
                                    </button>
                                </div>
                                {meta.input && (
                                    <div className={styles.ruleControl}>
                                        <input
                                            type="number"
                                            className={styles.limitInput}
                                            min={meta.min}
                                            max={meta.max}
                                            step={meta.step}
                                            value={cfg.limit}
                                            disabled={!cfg.enabled}
                                            onChange={(e) => {
                                                const value = e.target.valueAsNumber;
                                                if (Number.isNaN(value)) return;
                                                onChange(category, { limit: Math.min(meta.max, Math.max(meta.min, value)) });
                                            }}
                                            aria-label={`${meta.label} threshold`}
                                        />
                                        <span className={styles.unit}>{meta.unit}</span>
                                    </div>
                                )}
                            </li>
                        );
                    })}
                    {/* reset lives in normal flow at the end of the scrollable list */}
                    <li>
                        <CustomButton onClick={onReset} style={{ width: "100%" }}>
                            Reset to defaults
                        </CustomButton>
                    </li>
                </ul>
            </aside>
        </>
    );
};

export default RiskThresholdsPanel;
