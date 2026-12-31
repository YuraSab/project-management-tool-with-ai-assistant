import React, { memo, useState } from "react";
import { Pencil } from "lucide-react";
import { RiskDraftItem } from "../../types/riskChat";
import { TaskPriority, TaskStatus } from "../../types/task";
import { StatusText } from "../../ui";
import ActionStatusBadge from "./ActionStatusBadge";
import taskInfoStyles from "./TaskInfo.module.css";
import styles from './AIChat.module.css';
import draftStyles from "./RiskChat.module.css";

interface RiskDraftCardProps {
    items: RiskDraftItem[];
    onApply: () => void | Promise<void>;
    onCancel: () => void;
}

const isActionable = (item: RiskDraftItem): boolean =>
    item.status === 'pending' || item.status === 'failed';

const FIELD_LABELS: Record<string, string> = {
    status: "Status",
    priority: "Priority",
    deadline: "Deadline",
    assignee: "Assignee",
    check_in: "Activity",
};

// status/priority render as real badges; other fields stay plain text
const isBadgeField = (field: string): boolean => field === "status" || field === "priority";

// Proposed task mutations — explicit Apply/Cancel, never applied silently.
const RiskDraftCard = memo(({ items, onApply, onCancel }: RiskDraftCardProps) => {
    const [isBusy, setIsBusy] = useState(false);
    const hasActionable = items.some(isActionable);

    const runApply = async () => {
        setIsBusy(true);
        try {
            await onApply();
        } finally {
            setIsBusy(false);
        }
    };

    return (
        <div className={styles.actionCard}>
            <div className={styles.actionTitle}>Proposed task changes:</div>
            <div className={styles.actionsContent}>
                {items.map((item, index) => (
                    <div key={index} className={taskInfoStyles.actionDetails}>
                        <div className={taskInfoStyles.actionMainLine}>
                            <Pencil size={15} className={taskInfoStyles.actionIcon}/>
                            <strong>{item.draft.taskTitle}</strong>
                        </div>
                        {item.draft.summary && (
                            <div className={draftStyles.draftSummary}>{item.draft.summary}</div>
                        )}
                        <div className={taskInfoStyles.detailsList}>
                            {item.draft.changes.map((change, i) => (
                                <div key={i} className={taskInfoStyles.detailRow}>
                                    <span className={taskInfoStyles.fieldName}>{FIELD_LABELS[change.field] ?? change.field}:</span>
                                    <span className={taskInfoStyles.fieldValue}>
                                        {change.from || "—"} →{" "}
                                        {isBadgeField(change.field)
                                            ? <StatusText status={change.to as TaskStatus | TaskPriority} />
                                            : change.to}
                                    </span>
                                </div>
                            ))}
                        </div>
                        <ActionStatusBadge status={item.status}/>
                    </div>
                ))}
            </div>
            {hasActionable && (
                <div className={styles.actionButtons}>
                    <button onClick={() => void runApply()} className={styles.applyBtn} disabled={isBusy}>Apply</button>
                    <button onClick={onCancel} className={styles.cancelBtn} disabled={isBusy}>Cancel</button>
                </div>
            )}
        </div>
    );
});

RiskDraftCard.displayName = "RiskDraftCard";

export default RiskDraftCard;
