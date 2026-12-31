import { useMemo } from "react";
import { Sender } from "../../types/aiChat";
import { UserProfile } from "../../types/user";
import { DiagramConfig } from "../../types/projectAnalytics";
import { AnalyticActionExecutionContext, AnalyticChatAction } from "../../types/analyticChat";
import { RiskTaskDraft } from "../../types/riskChat";
import { useAnalyticChatActions } from "../../hooks/aiChat/useAnalyticChatActions";
import { useRiskChatActions } from "../../hooks/aiChat/useRiskChatActions";
import { AnalyticChatMessage, useAnalyticChatStore } from "../../store/analyticChatStore";
import { useProfileStore } from "../../store/profileStore";
import { CustomUserIcon, GeminiIcon } from '../../ui';
import AnalyticActionCard from "./AnalyticActionCard";
import RiskDraftCard from "./RiskDraftCard";
import { AnalyticActionDescribeContext } from "./analyticActionDescribe";
import ChatMessages from "./ChatMessages";

interface AnalyticMessagesProps {
    diagrams: DiagramConfig[];
    members: UserProfile[];
    /** Ids the user currently hides via diagramPreferencesService. */
    hiddenDiagramIds: string[];
    onExecuteAction?: (action: AnalyticChatAction, ctx: AnalyticActionExecutionContext) => Promise<string | void>;
    /** Risk mode: applies one validated draft's task mutations. */
    onExecuteDraft?: (draft: RiskTaskDraft) => Promise<void>;
}

const AnalyticMessages = ({ diagrams, members, hiddenDiagramIds, onExecuteAction, onExecuteDraft }: AnalyticMessagesProps) => {
    const profile = useProfileStore((state) => state.profile);
    const messages = useAnalyticChatStore((state) => state.messages);

    const { handleApply, handleCancel } = useAnalyticChatActions(onExecuteAction);
    const { handleApplyDrafts, handleCancelDrafts } = useRiskChatActions(onExecuteDraft);

    const describeContext = useMemo<AnalyticActionDescribeContext>(() => ({
        diagramById: new Map(diagrams.map(d => [d.id, d])),
        memberById: new Map(members.map(m => [m.uid, m])),
        hiddenIds: hiddenDiagramIds,
    }), [diagrams, members, hiddenDiagramIds]);

    return (
        <ChatMessages<AnalyticChatMessage>
            messages={messages}
            renderAvatar={(m) => m.role === Sender.user
                ? <CustomUserIcon title={profile?.displayName[0] ?? 'U'} size={32}/>
                : <GeminiIcon size={28}/>}
            renderMessageContent={(m) => (
                <>
                    {m.hint && (
                        <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginBottom: 4 }}>
                            {m.hint}
                        </div>
                    )}
                    {m.actionItems && m.actionItems.length > 0 ? (
                        <AnalyticActionCard
                            items={m.actionItems}
                            context={describeContext}
                            onApply={() => handleApply(m.id, m.actionItems || [])}
                            onCancel={() => handleCancel(m.id, m.actionItems || [])}
                        />
                    ) : null}
                    {m.draftItems && m.draftItems.length > 0 ? (
                        <RiskDraftCard
                            items={m.draftItems}
                            onApply={() => handleApplyDrafts(m.id, m.draftItems || [])}
                            onCancel={() => handleCancelDrafts(m.id, m.draftItems || [])}
                        />
                    ) : null}
                </>
            )}
        />
    );
};

export default AnalyticMessages;
