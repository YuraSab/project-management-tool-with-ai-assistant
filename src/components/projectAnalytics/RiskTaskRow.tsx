import { Calendar, ExternalLink, Sparkles } from "lucide-react";
import { Task } from "../../types/task";
import { UserProfile } from "../../types/user";
import { StatusText } from "../../ui";
import UserIconCollection from "../usersIconsCollection/UsersIconsCollection";
import { formatDateForInput } from "../../utils/dateFormat";
import kanbanStyles from "../kanban/kanbanCard/Kanban.module.css";
import styles from "./RisksView.module.css";

interface RiskTaskRowProps {
    task: Task;
    reason: string;
    members: UserProfile[];
    onOpen: (task: Task) => void;
    // Steps 5-6 will wire the AI fix flow; rendered disabled until then
    onFix?: (task: Task) => void;
}

// Compact read-only preview — reuses the kanban card chrome but no DnD/store coupling
const RiskTaskRow = ({ task, reason, members, onOpen, onFix }: RiskTaskRowProps) => {
    const assignees = members.filter(m => (task.assignedMembers ?? []).includes(m.uid));

    return (
        <div className={styles.taskItem}>
            {/* own shell (not cardMain) so the risk elevation shadow isn't overridden by kanban styles */}
            <div className={styles.taskCard}>
                <div className={kanbanStyles.titleRow}>
                    <h3 className={kanbanStyles.title}>{task.title}</h3>
                </div>
                <div className={styles.badgeRow}>
                    <StatusText status={task.status} />
                    {task.priority && task.priority !== "none" && (
                        <StatusText status={task.priority} />
                    )}
                </div>
                <div className={kanbanStyles.cardFooter}>
                    {task.endDate ? (
                        <div className={kanbanStyles.cardDeadline}>
                            <Calendar size={14} />
                            <span>{formatDateForInput(task.endDate)}</span>
                        </div>
                    ) : <span />}
                    {assignees.length > 0 && (
                        <div className={kanbanStyles.cardUsers}>
                            <UserIconCollection users={assignees} size={24} fontSize={15} />
                        </div>
                    )}
                </div>
            </div>
            <div className={styles.taskSide}>
                <div className={styles.taskActions}>
                    <button
                        type="button"
                        className={styles.iconBtn}
                        onClick={() => onOpen(task)}
                        title="Open task"
                        aria-label={`Open task ${task.title}`}
                    >
                        <ExternalLink size={15} />
                    </button>
                    <button
                        type="button"
                        className={`${styles.iconBtn} ${styles.iconBtnFix}`}
                        onClick={onFix ? () => onFix(task) : undefined}
                        disabled={!onFix}
                        title={onFix ? "AI fix" : "AI fix coming soon"}
                        aria-label={onFix ? `AI fix for ${task.title}` : "AI fix coming soon"}
                    >
                        <Sparkles size={15} />
                    </button>
                </div>
                <div className={styles.taskReason}>
                    <p className={styles.taskReasonText}>{reason}</p>
                </div>
            </div>
        </div>
    );
};

export default RiskTaskRow;
