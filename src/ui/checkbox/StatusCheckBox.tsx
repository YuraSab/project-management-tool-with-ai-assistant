import StatusText, { StatusType } from "../statusText/StatusText";
import styles from "./StatusCheckBox.module.css";

interface StatusCheckBoxProps<T extends StatusType> {
    status: T,
    setStatusFilter: (value: T) => void,
    checked?: boolean,
}

const StatusCheckBox = <T extends StatusType,>(
    { status, setStatusFilter, checked }: StatusCheckBoxProps<T>
) => (
    <div className={styles.wrapper}>
        <input
            type="checkbox"
            checked={checked ?? false}
            name="status"
            value={status}
            className={styles.checkbox}
            onChange={() => setStatusFilter(status)}
        />
        <span
            onClick={() => setStatusFilter(status)}
            className={styles.badge}
        >
            <StatusText status={status as StatusType} />
        </span>
    </div>
);

export default StatusCheckBox;