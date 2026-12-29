import { Task } from "../../../types/task";
import { useProjectUsers } from "../../../hooks/project/useProjectUsers";
import { useProjectControlStore } from "../../../store/projectControlStore";
import UserIconCollection from "../../usersIconsCollection/UsersIconsCollection";
import styles from "./Kanban.module.css";
import React from "react";
import { formatDateForInput } from "../../../utils/dateFormat";
import { BlockerStats, getTaskBlockers } from "../../../utils/taskDependencies";
import { Ban, Calendar } from "lucide-react";

interface KanbanCardProps {
    task: Task,
    blockers?: BlockerStats,
    handleOnTaskClick: (task: Task) => void,
}

const KanbanCard = ({ task, blockers, handleOnTaskClick }: KanbanCardProps) => {
    const { data: assignedMembersProfiles } = useProjectUsers(task.assignedMembers);
    const isLeftPanelActive = useProjectControlStore((state) => state.isLeftPanelActive);
    const isRightPanelActive = useProjectControlStore((state) => state.isRightPanelActive);
    const selectedTask = useProjectControlStore((state) => state.selectedTask);

    // Accent borders follow the store: edited task (blue), its blockers (orange)
    const highlightClass = !isRightPanelActive || !selectedTask ? ''
        : task.id === selectedTask.id ? styles.highlightSelected
        : getTaskBlockers(selectedTask).includes(task.id) ? styles.highlightBlockerActive
        : '';

    return (
        <div
            className={`${styles.cardMain} ${highlightClass}`}
            onClick={() => handleOnTaskClick(task)}
            role={'button'}
        >
            <div className={styles.titleRow}>
                <h3 className={`text-lg font-semibold ${styles.title}`}>{task.title}</h3>
                {blockers && blockers.total > 0 && (
                    <div
                        className={`${styles.blockedIndicator} ${blockers.active > 0 ? styles.blockedIndicatorActive : styles.blockedIndicatorResolved}`}
                        title={blockers.active > 0 ? "Blocked by unfinished tasks" : "All blockers are done"}
                    >
                        <Ban size={24} />
                    </div>
                )}
            </div>
            <p className={`text-sm text-gray-600 ${styles.description}`}>{task.description}</p>
            <div className={styles.cardFooter}>
                {task.endDate && (
                    <div className={styles.cardDeadline}>
                        <Calendar size={14} />
                        <span>{formatDateForInput(task.endDate)}</span>
                    </div>
                )}
                {assignedMembersProfiles && (
                    <div className={styles.cardUsers}>
                        <UserIconCollection
                            users={assignedMembersProfiles}
                            size={(isLeftPanelActive && isRightPanelActive) ? 24 : 28}
                            fontSize={(isLeftPanelActive && isRightPanelActive) ? 16 : 18}
                        />
                    </div>
                )}
            </div>
        </div>
    );
};

KanbanCard.displayName = "KanbanCard";

export default React.memo(KanbanCard);