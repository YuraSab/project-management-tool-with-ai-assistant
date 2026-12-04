import { SortOption } from "../../types/task.ts";
import styles from "./FormSelect.module.css";

interface CustomSelectProps {
    value: SortOption,
    onChange: (value: SortOption) => void,
    options: SortOption[],
}

const CustomSelect = ({ value, onChange, options }: CustomSelectProps) => {
    return <select 
        value={value} 
        onChange={(event) => onChange(event.target.value as SortOption)} 
        className={styles.customSelect}
    >
            { options.map((option) => <option value={option} key={option}>{option}</option>) }
    </select>
}

export default CustomSelect;