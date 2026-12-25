import React, { memo, useState } from "react";
import { HighlightColor } from "../../types/user.ts";
import { AnalyticChatActionType } from "../../types/analyticChat";
import { AnalyticActionItem, AnalyticActionItemStatus } from "../../store/analyticChatStore";
import { useProfileStore } from "../../store/profileStore.ts";
import { AnalyticActionDescribeContext, describeAnalyticAction } from "./analyticActionDescribe";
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

const STATUS_LABELS: Record<AnalyticActionItemStatus, string> = {
    pending: "Pending",
    applied: "Applied",
    failed: "Failed",
    cancelled: "Cancelled",
};

const statusColor = (status: AnalyticActionItemStatus): string => {
    switch (status) {
        case 'applied': return 'var(--color-green)';
        case 'failed': return 'var(--color-red)';
        default: return 'var(--color-text-secondary)';
    }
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
                {items.map((item, index) => (
                    <div key={index} className={styles.actionItem}>
                        <label>{ACTION_TYPE_LABELS[item.action.type]}</label>
                        <div
                            className={styles.actionValue}
                            style={{
                                whiteSpace: 'pre-line',
                                ...(isDeleteAction(item) ? { color: 'var(--color-red)' } : {}),
                            }}
                        >
                            {describeAnalyticAction(item.action, describeContext)}
                        </div>
                        <div style={{ fontSize: 11, color: statusColor(item.status), fontWeight: 600, marginTop: 2 }}>
                            {STATUS_LABELS[item.status]}
                        </div>
                    </div>
                ))}
            </div>
            {hasActionable && confirmingDelete ? (
                <>
                    <div className={styles.actionValue} style={{ color: 'var(--color-red)' }}>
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
