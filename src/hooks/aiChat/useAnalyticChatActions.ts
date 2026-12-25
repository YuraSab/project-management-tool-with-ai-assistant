import { useShallow } from "zustand/react/shallow";
import { Sender } from "../../types/aiChat";
import { AnalyticActionExecutionContext, AnalyticChatAction } from "../../types/analyticChat";
import { AnalyticActionItem, useAnalyticChatStore } from "../../store/analyticChatStore";
import { toast } from "../../utils/toaster";

const isActionable = (item: AnalyticActionItem): boolean =>
    item.status === 'pending' || item.status === 'failed';

// Apply/cancel lifecycle for analytic action cards. Actions run sequentially
// through the injected executor (real diagram mutations); each item gets its
// own status so partial failures stay visible and applied items can't re-run.
export const useAnalyticChatActions = (
    // Executors may return the id of a diagram they created so later actions
    // in the same batch can reference it via the "__new__" sentinel.
    executeAction?: (action: AnalyticChatAction, ctx: AnalyticActionExecutionContext) => Promise<string | void>
) => {
    const { addMessage, updateActionStatus } = useAnalyticChatStore(useShallow((state) => ({
        addMessage: state.addMessage,
        updateActionStatus: state.updateActionStatus,
    })));

    const handleApply = async (messageId: string, items: AnalyticActionItem[]) => {
        const actionable = items.filter(isActionable);
        if (actionable.length === 0) return;

        let failedCount = 0;
        const createdIds: string[] = [];
        for (let i = 0; i < items.length; i++) {
            const item = items[i];
            if (!isActionable(item)) continue;

            // Preview mode (no executor wired yet): resolve as applied.
            if (!executeAction) {
                updateActionStatus(messageId, i, 'applied');
                continue;
            }

            try {
                const createdId = await executeAction(item.action, { createdIds: [...createdIds] });
                if (typeof createdId === 'string') createdIds.push(createdId);
                updateActionStatus(messageId, i, 'applied');
            } catch (error) {
                failedCount += 1;
                updateActionStatus(messageId, i, 'failed');
                console.error("AnalyticChat action failed:", error);
            }
        }

        if (failedCount > 0) {
            toast.error(`${failedCount} diagram action(s) failed to apply`);
            addMessage({
                role: Sender.model,
                text: `⚠️ ${failedCount} of ${actionable.length} diagram change(s) could not be applied.`
            });
        } else {
            addMessage({
                role: Sender.model,
                text: "✅ The proposed diagram changes have been applied."
            });
        }
    };

    const handleCancel = (messageId: string, items: AnalyticActionItem[]) => {
        let cancelledCount = 0;
        items.forEach((item, index) => {
            if (isActionable(item)) {
                updateActionStatus(messageId, index, 'cancelled');
                cancelledCount += 1;
            }
        });
        if (cancelledCount === 0) return;
        addMessage({
            role: Sender.model,
            text: "🗑️ The proposed diagram changes have been cancelled."
        });
    };

    return { handleApply, handleCancel };
};
