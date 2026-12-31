import { useShallow } from "zustand/react/shallow";
import { Sender } from "../../types/aiChat";
import { RiskDraftItem, RiskTaskDraft } from "../../types/riskChat";
import { useAnalyticChatStore } from "../../store/analyticChatStore";
import { toast } from "../../utils/toaster";

const isActionable = (item: RiskDraftItem): boolean =>
    item.status === 'pending' || item.status === 'failed';

// Apply/cancel lifecycle for risk draft cards — mirrors useAnalyticChatActions.
// Drafts run sequentially through the injected executor (real task mutations);
// each item gets its own status so partial failures stay visible.
export const useRiskChatActions = (
    executeDraft?: (draft: RiskTaskDraft) => Promise<void>
) => {
    const { addMessage, updateDraftStatus } = useAnalyticChatStore(useShallow((state) => ({
        addMessage: state.addMessage,
        updateDraftStatus: state.updateDraftStatus,
    })));

    const handleApplyDrafts = async (messageId: string, items: RiskDraftItem[]) => {
        const actionable = items.filter(isActionable);
        if (actionable.length === 0) return;

        let failedCount = 0;
        for (let i = 0; i < items.length; i++) {
            const item = items[i];
            if (!isActionable(item)) continue;

            try {
                await executeDraft?.(item.draft);
                updateDraftStatus(messageId, i, 'applied');
            } catch (error) {
                failedCount += 1;
                updateDraftStatus(messageId, i, 'failed');
                console.error("RiskChat draft failed:", error);
            }
        }

        if (failedCount > 0) {
            toast.error(`${failedCount} task fix(es) failed to apply`);
            addMessage({
                role: Sender.model,
                text: `⚠️ ${failedCount} of ${actionable.length} proposed task change(s) could not be applied.`
            });
        } else {
            addMessage({
                role: Sender.model,
                text: "✅ The proposed task changes have been applied."
            });
        }
    };

    const handleCancelDrafts = (messageId: string, items: RiskDraftItem[]) => {
        let cancelledCount = 0;
        items.forEach((item, index) => {
            if (isActionable(item)) {
                updateDraftStatus(messageId, index, 'cancelled');
                cancelledCount += 1;
            }
        });
        if (cancelledCount === 0) return;
        addMessage({
            role: Sender.model,
            text: "🗑️ The proposed task changes have been cancelled."
        });
    };

    return { handleApplyDrafts, handleCancelDrafts };
};
