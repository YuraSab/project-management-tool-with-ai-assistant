import React, { memo, useState } from "react";
import { ArrowUpDown, Eye, LucideIcon, Pencil, Plus, Trash2 } from "lucide-react";
import { HighlightColor } from "../../types/user.ts";
import { AnalyticChatActionType } from "../../types/analyticChat";
import { AnalyticActionItem } from "../../store/analyticChatStore";
import { useProfileStore } from "../../store/profileStore.ts";
import ActionStatusBadge from "./ActionStatusBadge";
import { AnalyticActionDescribeContext, describeAnalyticAction } from "./analyticActionDescribe";
import taskInfoStyles from "./TaskInfo.module.css";
import styles from './AIChat.module.css';

interface AnalyticActionCardProps {
    items: AnalyticActionItem[],
    onApply: () => void | Promise<void>,
    onCancel: () => void;
    /** Resolves diagram/member ids to names and current state for rich previews. */
    context: AnalyticActionDescribeContext,
}

const isActionable = (item: AnalyticActionItem): boolean =>
    item.status === 'pending' || item.status === 'failed';

const isDeleteAction = (item: AnalyticActionItem): boolean =>
    item.action.type === AnalyticChatActionType.DELETE_DIAGRAM;

const ACTION_TYPE_LABELS: Record<AnalyticChatActionType, string> = {
    [AnalyticChatActionType.CREATE_DIAGRAM]: "Create",
    [AnalyticChatActionType.UPDATE_DIAGRAM]: "Update",
    [AnalyticChatActionType.DELETE_DIAGRAM]: "Delete",
    [AnalyticChatActionType.REORDER_DIAGRAMS]: "Reorder",
    [AnalyticChatActionType.TOGGLE_DIAGRAM_VISIBILITY]: "Visibility",
};

const ACTION_TYPE_ICONS: Record<AnalyticChatActionType, LucideIcon> = {
    [AnalyticChatActionType.CREATE_DIAGRAM]: Plus,
    [AnalyticChatActionType.UPDATE_DIAGRAM]: Pencil,
    [AnalyticChatActionType.DELETE_DIAGRAM]: Trash2,
    [AnalyticChatActionType.REORDER_DIAGRAMS]: ArrowUpDown,
    [AnalyticChatActionType.TOGGLE_DIAGRAM_VISIBILITY]: Eye,
};

const AnalyticActionCard = memo(({ items, onApply, onCancel, context }: AnalyticActionCardProps) => {
    const highlightColor = useProfileStore((state) => state.profile?.highlightColor) ?? HighlightColor.Purple;
    const [confirmingDelete, setConfirmingDelete] = useState(false);
    const [isBusy, setIsBusy] = useState(false);

    const actionableItems = items.filter(isActionable);
    const hasActionable = actionableItems.length > 0;
    const deleteCount = actionableItems.filter(isDeleteAction).length;
    const hasDelete = items.some(isDeleteAction);

    // Names of creates that will run in the next apply — lets "__new__"
    // placeholders in reorder/update previews show real diagram names.
    const pendingCreateNames = actionableItems.flatMap(item =>
        item.action.type === AnalyticChatActionType.CREATE_DIAGRAM
            ? [item.action.payload.name]
            : []
    );
    const describeContext = { ...context, pendingCreateNames };

    const runApply = async () => {
        setIsBusy(true);
        try {
            await onApply();
        } finally {
            setIsBusy(false);
            setConfirmingDelete(false);
        }
    };

    const handleApplyClick = () => {
        // Deletes get a two-step confirm so a stray Apply can't remove a diagram.
        if (deleteCount > 0 && !confirmingDelete) {
            setConfirmingDelete(true);
            return;
        }
        void runApply();
    };

    return (
        <div
            className={styles.actionCard}
            style={{
                '--local-color': hasDelete ? 'var(--color-red)' : `var(--color-${highlightColor})`,
            } as React.CSSProperties}
        >
            <div className={styles.actionTitle}>Diagram changes:</div>
            <div className={styles.actionsContent}>
                {items.map((item, index) => {
                    const Icon = ACTION_TYPE_ICONS[item.action.type];
                    return (
                        <div key={index} className={taskInfoStyles.actionDetails}>
                            <div className={taskInfoStyles.actionMainLine}>
                                <Icon size={15} className={taskInfoStyles.actionIcon}/>
                                <strong>{item.action.title || ACTION_TYPE_LABELS[item.action.type]}</strong>
                            </div>
                            <div className={taskInfoStyles.detailsList}>
                                {describeAnalyticAction(item.action, describeContext).map((row, i) => (
                                    <div key={i} className={taskInfoStyles.detailRow}>
                                        {row.label && <span className={taskInfoStyles.fieldName}>{row.label}:</span>}
                                        <span
                                            className={taskInfoStyles.fieldValue}
                                            style={row.muted
                                                ? { color: 'var(--color-text-secondary)', fontStyle: 'italic' }
                                                : undefined}
                                        >
                                            {row.content}
                                        </span>
                                    </div>
                                ))}
                            </div>
                            <ActionStatusBadge status={item.status}/>
                        </div>
                    );
                })}
            </div>
            {hasActionable && confirmingDelete ? (
                <>
                    <div className={taskInfoStyles.fieldValue} style={{ color: 'var(--color-red)' }}>
                        ⚠️ This will permanently delete {deleteCount} diagram(s).
                    </div>
                    <div className={styles.actionButtons}>
                        <button onClick={() => void runApply()} className={styles.applyBtn} disabled={isBusy}>Confirm &amp; apply</button>
                        <button onClick={() => setConfirmingDelete(false)} className={styles.cancelBtn} disabled={isBusy}>Back</button>
                    </div>
                </>
            ) : hasActionable ? (
                <div className={styles.actionButtons}>
                    <button onClick={handleApplyClick} className={styles.applyBtn} disabled={isBusy}>Apply</button>
                    <button onClick={onCancel} className={styles.cancelBtn} disabled={isBusy}>Cancel</button>
                </div>
            ) : null}
        </div>
    );
});

AnalyticActionCard.displayName = "AnalyticActionCard";

export default AnalyticActionCard;
