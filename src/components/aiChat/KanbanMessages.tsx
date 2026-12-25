import { Sender } from "../../types/aiChat";
import { useAIChatActions } from "../../hooks/aiChat/useAIChatActions";
import { AIChatMessage, useAIChatStore } from "../../store/aiChatStore";
import { useProfileStore } from "../../store/profileStore";
import { CustomUserIcon, GeminiIcon } from '../../ui';
import ActionCard from "./ActionCard";
import ProjectSummaryCard from "./ProjectSummaryCard";
import ChatMessages from "./ChatMessages";

const KanbanMessages = () => {
    const profile = useProfileStore((state) => state.profile);
    const messages = useAIChatStore((state) => state.messages);

    const { handleApply, handleCancel } = useAIChatActions();

    return (
        <ChatMessages<AIChatMessage>
            messages={messages}
            renderAvatar={(m) => m.role === Sender.user
                ? <CustomUserIcon title={profile?.displayName[0] ?? 'U'} size={32}/>
                : <GeminiIcon size={28}/>}
            renderMessageContent={(m) => (<>
                {m.summary && (
                    <ProjectSummaryCard summary={m.summary} />
                )}
                {m.pendingActions && m.pendingActions.length > 0 && (
                    <ActionCard
                        actions={m.pendingActions}
                        isResolved={Boolean(m.actionStatus)}
                        status={m.actionStatus}
                        onApply={() => handleApply(m.id, m.pendingActions || [])}
                        onCancel={() => handleCancel(m.id)}
                    />
                )}
            </>)}
        />
    );
};

export default KanbanMessages;
