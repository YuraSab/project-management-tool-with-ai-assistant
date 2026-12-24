import { DateRangePreset } from "../types/projectAnalytics";
import { DATE_RANGE_PRESETS } from "../constants/projectAnalytics";

export interface DateRange {
    from: string; // YYYY-MM-DD, local timezone
    to: string;   // YYYY-MM-DD, local timezone
}

export const DATE_RANGE_PRESET_LABELS: Record<DateRangePreset, string> = {
    custom: "Custom",
    today: "Today",
    this_week: "This week (Mon–Sun)",
    this_month: "This month",
};

export const DATE_RANGE_PRESET_OPTIONS: readonly DateRangePreset[] = DATE_RANGE_PRESETS;

export const isDateRangePreset = (value: unknown): value is DateRangePreset =>
    typeof value === "string" && (DATE_RANGE_PRESET_OPTIONS as readonly string[]).includes(value);

const pad2 = (value: number): string => String(value).padStart(2, "0");

// Local-timezone YYYY-MM-DD (unlike toISOString, which is UTC).
const toLocalISODate = (date: Date): string =>
    `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;

const startOfDay = (date: Date): Date =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate());

export const resolveDateRangePreset = (preset: DateRangePreset, now: Date = new Date()): DateRange => {
    const today = startOfDay(now);
    switch (preset) {
        case "today":
            return { from: toLocalISODate(today), to: toLocalISODate(today) };
        case "this_week": {
            // getDay(): 0 = Sunday .. 6 = Saturday; offset back to Monday.
            const daysSinceMonday = (today.getDay() + 6) % 7;
            const monday = new Date(today);
            monday.setDate(today.getDate() - daysSinceMonday);
            const sunday = new Date(monday);
            sunday.setDate(monday.getDate() + 6);
            return { from: toLocalISODate(monday), to: toLocalISODate(sunday) };
        }
        case "this_month": {
            const first = new Date(today.getFullYear(), today.getMonth(), 1);
            const last = new Date(today.getFullYear(), today.getMonth() + 1, 0);
            return { from: toLocalISODate(first), to: toLocalISODate(last) };
        }
        default:
            return { from: "", to: "" };
    }
};

// Presets other than "custom"/undefined override the stored manual dates;
// the resolved range is computed at call time so it stays dynamic.
export const resolveEffectiveDateRange = (
    preset: DateRangePreset | undefined,
    from: string = "",
    to: string = "",
    now: Date = new Date()
): DateRange =>
    preset && preset !== "custom" ? resolveDateRangePreset(preset, now) : { from, to };
