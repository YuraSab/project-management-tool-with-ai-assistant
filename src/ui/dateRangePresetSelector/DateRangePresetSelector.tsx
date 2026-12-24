import { DateRangePreset } from "../../types/projectAnalytics";
import { DATE_RANGE_PRESET_LABELS, DATE_RANGE_PRESET_OPTIONS } from "../../utils/dateRangePreset";
import CustomSelect from "../select/CustomSelect";
import DateInput from "../input/DateInput";
import Title from "../title/Title";
import styles from "./DateRangePresetSelector.module.css";

interface DateRangePresetSelectorProps {
    label: string;
    preset: DateRangePreset;
    // Effective from/to values to display. When `preset` is not "custom",
    // callers should pass the dynamically resolved range.
    from: string;
    to: string;
    onPresetChange: (preset: DateRangePreset) => void;
    onDateChange: (field: "from" | "to", value: string) => void;
    disabled?: boolean;
}

const DateRangePresetSelector = ({
    label,
    preset,
    from,
    to,
    onPresetChange,
    onDateChange,
    disabled,
}: DateRangePresetSelectorProps) => (
    <div className={styles.root}>
        <Title text={`${label} preset:`} />
        <CustomSelect<DateRangePreset>
            value={preset}
            onChange={onPresetChange}
            options={DATE_RANGE_PRESET_OPTIONS}
            labelOf={(option) => DATE_RANGE_PRESET_LABELS[option]}
            disabled={disabled}
        />
        <div className={styles.rangeRow}>
            <div className={styles.field}>
                <Title text={`${label} from:`} />
                <DateInput
                    value={from}
                    onChange={(value) => onDateChange("from", value)}
                    disabled={disabled}
                />
            </div>
            <div className={styles.field}>
                <Title text={`${label} to:`} />
                <DateInput
                    value={to}
                    onChange={(value) => onDateChange("to", value)}
                    disabled={disabled}
                />
            </div>
        </div>
    </div>
);

export default DateRangePresetSelector;
