import { CSSProperties, useEffect, useState } from "react";
import { Trash2, X } from "lucide-react";
import {
    DiagramChartType, DiagramConfig, DiagramFilters, DiagramMetric,
    DEFAULT_DIAGRAM_FILTERS,
} from "../../types/projectAnalytics";
import {
    TASK_CATEGORIES, TASK_PRIORITIES, TASK_STATUSES, TASK_TYPES,
    Task, TaskCategory, TaskPriority, TaskStatus, TaskType,
} from "../../types/task";
import { UserProfile, HighlightColor } from "../../types/user";
import { useProfileStore } from "../../store/profileStore";
import { formatDateForInput, getTime } from "../../utils/dateFormat";
import {
    CustomButton, CustomSelect, CustomUserIcon, DateInput, NoStatusCheckBox,
    StatusCheckBox, TextInput, Title,
} from "../../ui";
import { capitalizeLabel } from "../../utils/projectAnalytics";
import styles from "./DiagramSettingsModal.module.css";

interface DiagramSettingsModalProps {
    diagram: DiagramConfig;
    mode: "create" | "edit";
    tasks: Task[];
    members: UserProfile[];
    onSave: (diagram: DiagramConfig) => void;
    onDelete: () => void;
    onClose: () => void;
}

const CHART_TYPE_OPTIONS: readonly DiagramChartType[] = ["bar", "pie", "donut", "line"];
const METRIC_OPTIONS: readonly DiagramMetric[] = [
    "status", "member", "category", "type", "priority", "deadlines_overall",
];

const toggleValue = <T,>(list: T[], value: T): T[] =>
    list.includes(value) ? list.filter(item => item !== value) : [...list, value];

interface ChipGroupProps<T extends string> {
    label: string;
    options: readonly T[];
    selected: T[];
    fallback?: readonly T[];
    labelOf: (value: T) => string;
    onToggle: (value: T) => void;
}

const ChipGroup = <T extends string>({ label, options, selected, fallback, labelOf, onToggle }: ChipGroupProps<T>) => {
    const effective = selected.length > 0 ? selected : [...(fallback ?? [])];
    return (
        <div className={styles.field}>
            <Title text={label} />
            <div className={styles.chips}>
                {options.map(option => {
                    const active = effective.includes(option);
                    return (
                        <button
                            key={option}
                            type="button"
                            className={`${styles.chip} ${active ? styles.chipActive : ""}`}
                            aria-pressed={active}
                            onClick={() => onToggle(option)}
                        >
                            {labelOf(option)}
                        </button>
                    );
                })}
            </div>
        </div>
    );
};

const ALL_PRIORITIES: TaskPriority[] = [...TASK_PRIORITIES, "none"];

const coversAll = <T,>(selected: readonly T[], all: readonly T[]): boolean =>
    all.every(value => selected.includes(value));

const normalizeFilters = (filters: DiagramFilters, allMemberIds: string[]): DiagramFilters => ({
    ...filters,
    memberIds: coversAll(filters.memberIds, allMemberIds) ? [] : filters.memberIds,
    statuses: coversAll(filters.statuses, TASK_STATUSES) ? [] : filters.statuses,
    priorities: coversAll(filters.priorities, ALL_PRIORITIES) ? [] : filters.priorities,
    types: coversAll(filters.types, TASK_TYPES) ? [] : filters.types,
    categories: coversAll(filters.categories, TASK_CATEGORIES) ? [] : filters.categories,
});

const DiagramSettingsModal = ({ diagram, mode, tasks, members, onSave, onDelete, onClose }: DiagramSettingsModalProps) => {
    const [draft, setDraft] = useState<DiagramConfig>(diagram);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const highlightColor = useProfileStore((state) => state.profile?.highlightColor ?? HighlightColor.Purple);

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") onClose();
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [onClose]);

    const updateFilters = (patch: Partial<DiagramFilters>) => {
        setDraft(prev => ({ ...prev, filters: { ...prev.filters, ...patch } }));
    };

    const memberLabel = (member: UserProfile): string =>
        member.displayName || member.email || member.uid;

    const memberUids = members.map(m => m.uid);
    const effectiveMemberIds = draft.filters.memberIds.length > 0 ? draft.filters.memberIds : memberUids;

    const toggleMember = (uid: string) => {
        updateFilters({ memberIds: toggleValue(effectiveMemberIds, uid) });
    };

    const clearDates = () => {
        updateFilters({ deadlineFrom: "", deadlineTo: "", createdFrom: "", createdTo: "" });
    };

    const effectiveSelection = <T,>(selected: T[], all: readonly T[]): T[] =>
        selected.length > 0 ? selected : [...all];

    const fillDatesFromTasks = () => {
        let endMin = Infinity, endMax = 0, createdMin = Infinity, createdMax = 0;
        tasks.forEach(task => {
            const end = getTime(task.endDate);
            if (end > 0) {
                endMin = Math.min(endMin, end);
                endMax = Math.max(endMax, end);
            }
            const created = getTime(task.createdAt);
            if (created > 0) {
                createdMin = Math.min(createdMin, created);
                createdMax = Math.max(createdMax, created);
            }
        });
        updateFilters({
            deadlineFrom: endMin === Infinity ? "" : formatDateForInput(endMin),
            deadlineTo: endMax === 0 ? "" : formatDateForInput(endMax),
            createdFrom: createdMin === Infinity ? "" : formatDateForInput(createdMin),
            createdTo: createdMax === 0 ? "" : formatDateForInput(createdMax),
        });
    };

    const handleSave = () => {
        onSave({ ...draft, filters: normalizeFilters(draft.filters, memberUids) });
    };

    return (
        <div className={styles.overlay} onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
            <div
                className={styles.modal}
                role="dialog"
                aria-modal="true"
                aria-label={`Settings for ${draft.name}`}
                style={{ "--accent": `var(--color-${highlightColor})` } as CSSProperties}
            >
                <header className={styles.header}>
                    <h3 className={styles.title}>{mode === "create" ? "Add Diagram" : "Diagram Settings"}</h3>
                    <button type="button" className={styles.closeButton} onClick={onClose} aria-label="Close settings">
                        <X size={18} />
                    </button>
                </header>

                <div className={styles.body}>
                    <div className={styles.field}>
                        <Title text="Name:" />
                        <TextInput
                            name="diagramName"
                            value={draft.name}
                            onChange={(value) => setDraft(prev => ({ ...prev, name: value }))}
                        />
                    </div>

                    <div className={styles.row}>
                        <div className={styles.field}>
                            <Title text="Chart type:" />
                            <CustomSelect<DiagramChartType>
                                value={draft.chartType}
                                onChange={(value) => setDraft(prev => ({ ...prev, chartType: value }))}
                                options={CHART_TYPE_OPTIONS}
                            />
                        </div>
                        <div className={styles.field}>
                            <Title text="Metric:" />
                            <CustomSelect<DiagramMetric>
                                value={draft.metric}
                                onChange={(value) => setDraft(prev => ({ ...prev, metric: value }))}
                                options={METRIC_OPTIONS}
                            />
                        </div>
                    </div>

                    <div className={styles.section}>
                        <div className={styles.datesGrid}>
                            <div className={styles.field}>
                                <Title text="Deadline from:" />
                                <DateInput value={draft.filters.deadlineFrom}
                                    onChange={(value) => updateFilters({ deadlineFrom: value })} />
                            </div>
                            <div className={styles.field}>
                                <Title text="Deadline to:" />
                                <DateInput value={draft.filters.deadlineTo}
                                    onChange={(value) => updateFilters({ deadlineTo: value })} />
                            </div>
                            <div className={styles.field}>
                                <Title text="Created from:" />
                                <DateInput value={draft.filters.createdFrom}
                                    onChange={(value) => updateFilters({ createdFrom: value })} />
                            </div>
                            <div className={styles.field}>
                                <Title text="Created to:" />
                                <DateInput value={draft.filters.createdTo}
                                    onChange={(value) => updateFilters({ createdTo: value })} />
                            </div>
                        </div>
                        <div className={styles.dateActions}>
                            <button
                                type="button"
                                className={styles.fillButton}
                                onClick={fillDatesFromTasks}
                                disabled={tasks.length === 0}
                            >
                                Fill dates by tasks
                            </button>
                            <button
                                type="button"
                                className={styles.fillButton}
                                onClick={clearDates}
                                disabled={!draft.filters.deadlineFrom && !draft.filters.deadlineTo && !draft.filters.createdFrom && !draft.filters.createdTo}
                            >
                                Clear dates
                            </button>
                        </div>

                        <div className={styles.field}>
                            <Title text="Statuses:" />
                            <div className={styles.badgeRow}>
                                {TASK_STATUSES.map((status) => (
                                    <StatusCheckBox<TaskStatus>
                                        key={status}
                                        status={status}
                                        checked={effectiveSelection(draft.filters.statuses, TASK_STATUSES).includes(status)}
                                        setStatusFilter={(value) => updateFilters({ statuses: toggleValue(effectiveSelection(draft.filters.statuses, TASK_STATUSES), value) })}
                                    />
                                ))}
                            </div>
                        </div>

                        <div className={styles.field}>
                            <Title text="Priorities:" />
                            <div className={styles.badgeRow}>
                                {TASK_PRIORITIES.map((priority) => (
                                    <StatusCheckBox<TaskPriority>
                                        key={priority}
                                        status={priority}
                                        checked={effectiveSelection(draft.filters.priorities, ALL_PRIORITIES).includes(priority)}
                                        setStatusFilter={(value) => updateFilters({ priorities: toggleValue(effectiveSelection(draft.filters.priorities, ALL_PRIORITIES), value) })}
                                    />
                                ))}
                            </div>
                        </div>

                        <div className={styles.field}>
                            <Title text="Members:" />
                            {members.length === 0 ? (
                                <span className={styles.emptyMembers}>No project members</span>
                            ) : (
                                <div className={styles.chips}>
                                    {members.map(member => {
                                        const active = effectiveMemberIds.includes(member.uid);
                                        return (
                                            <button
                                                key={member.uid}
                                                type="button"
                                                className={`${styles.memberChip} ${active ? styles.memberChipActive : ""}`}
                                                aria-pressed={active}
                                                onClick={() => toggleMember(member.uid)}
                                            >
                                                <CustomUserIcon
                                                    title={memberLabel(member)}
                                                    backgroundColor={member.iconColor}
                                                    size={20}
                                                    fontSize={12}
                                                />
                                                <span className={styles.memberChipLabel}>{memberLabel(member)}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                            <NoStatusCheckBox
                                text="Unassigned tasks"
                                checked={draft.filters.includeUnassigned}
                                onChange={(checked) => updateFilters({ includeUnassigned: checked })}
                            />
                        </div>

                        <ChipGroup<TaskType>
                            label="Types:"
                            options={TASK_TYPES}
                            selected={draft.filters.types}
                            fallback={TASK_TYPES}
                            labelOf={capitalizeLabel}
                            onToggle={(value) => updateFilters({ types: toggleValue(effectiveSelection(draft.filters.types, TASK_TYPES), value) })}
                        />
                        <ChipGroup<TaskCategory>
                            label="Categories:"
                            options={TASK_CATEGORIES}
                            selected={draft.filters.categories}
                            fallback={TASK_CATEGORIES}
                            labelOf={capitalizeLabel}
                            onToggle={(value) => updateFilters({ categories: toggleValue(effectiveSelection(draft.filters.categories, TASK_CATEGORIES), value) })}
                        />

                        <div className={styles.field}>
                            <Title text="Empty values:" />
                            <div className={styles.badgeRow}>
                                <NoStatusCheckBox
                                    text="No type"
                                    checked={draft.filters.includeNoType !== false}
                                    onChange={(checked) => updateFilters({ includeNoType: checked })}
                                />
                                <NoStatusCheckBox
                                    text="No category"
                                    checked={draft.filters.includeNoCategory !== false}
                                    onChange={(checked) => updateFilters({ includeNoCategory: checked })}
                                />
                                <NoStatusCheckBox
                                    text="No priority"
                                    checked={draft.filters.includeNoPriority !== false}
                                    onChange={(checked) => updateFilters({ includeNoPriority: checked })}
                                />
                                <NoStatusCheckBox
                                    text="No deadline"
                                    checked={draft.filters.includeNoDeadline !== false}
                                    onChange={(checked) => updateFilters({ includeNoDeadline: checked })}
                                />
                            </div>
                        </div>
                    </div>
                </div>

                <footer className={styles.footer}>
                    <div className={styles.footerLeft}>
                        {mode === "edit" && (
                            <button
                                type="button"
                                className={`${styles.footerButton} ${styles.deleteButton} ${confirmDelete ? styles.deleteConfirm : ""}`}
                                onClick={() => (confirmDelete ? onDelete() : setConfirmDelete(true))}
                                onBlur={() => setConfirmDelete(false)}
                            >
                                <Trash2 size={15} />
                                {confirmDelete ? "Confirm delete?" : "Delete"}
                            </button>
                        )}
                        <button
                            type="button"
                            className={`${styles.footerButton} ${styles.resetButton}`}
                            onClick={() => updateFilters({ ...DEFAULT_DIAGRAM_FILTERS })}
                        >
                            Reset filters
                        </button>
                    </div>
                    <CustomButton style={{ flex: 1, minWidth: 160 }} onClick={handleSave}>
                        {mode === "create" ? "Add Diagram" : "Save"}
                    </CustomButton>
                </footer>
            </div>
        </div>
    );
};

export default DiagramSettingsModal;
