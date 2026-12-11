import { ProjectStatus } from "../../types/project";
import { TaskPriority, TaskStatus } from "../../types/task";
import styles from "./StatusText.module.css";

export type StatusType = TaskStatus | ProjectStatus | TaskPriority;

interface StatusTextProps {
    status: StatusType
}

const statusLabels: { [key in TaskStatus | ProjectStatus | TaskPriority ]: string } = {
    todo: "Todo",
    in_progress: "In progress",
    done: "Done",
    declined: "Declined",
    planned: "Planned",
    completed: "Completed",
    low: "Low",
    medium: "Medium",
    high: "High",
    none: "None",
}

const statusClasses: { [key in TaskStatus | ProjectStatus | TaskPriority]: string } = {
    todo: styles.blue,
    planned: styles.blue,
    in_progress: styles.yellow,
    completed: styles.green,
    done: styles.green,
    declined: styles.declined,
    low: styles.green,
    medium: styles.yellow,
    high: styles.red,
    none: styles.gray,
}

const StatusText = ({ status, ...props }: StatusTextProps) => (
    <span
        className={`${styles.textBlock} ${statusClasses[status]}`}
        {...props}
    >
            {statusLabels[status]}
    </span>
);

export default StatusText;