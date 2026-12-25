import React, { ReactNode } from "react";
import { ANALYTIC_NEW_DIAGRAM_REF, AnalyticChatAction, AnalyticChatActionType } from "../../types/analyticChat";
import { DateRangePreset, DiagramConfig, DiagramFilters } from "../../types/projectAnalytics";
import { UserProfile } from "../../types/user";
import { ALL_PRIORITIES, DEFAULT_DIAGRAM_FILTERS, METRIC_LABELS } from "../../constants/projectAnalytics";
import { TASK_CATEGORIES, TASK_STATUSES, TASK_TYPES } from "../../types/task";
import { DATE_RANGE_PRESET_LABELS } from "../../utils/dateRangePreset";
import { capitalizeLabel, normalizeDiagramFilters, PRIORITY_LABELS, STATUS_LABELS } from "../../utils/projectAnalytics";
import UserIconCollection from "../usersIconsCollection/UsersIconsCollection";

export interface AnalyticActionDescribeContext {
    diagramById: ReadonlyMap<string, DiagramConfig>;
    memberById: ReadonlyMap<string, UserProfile>;
    hiddenIds: readonly string[];
    /** Names of create_diagram actions still awaiting apply in this card —
     *  resolves the "__new__" sentinel to something readable. */
    pendingCreateNames?: readonly string[];
}

interface FilterDimension {
    key: string;
    label: string;
    text: string;
}

const joinLabels = (labels: string[]): string =>
    labels.length <= 4 ? labels.join(', ') : `${labels.slice(0, 3).join(', ')} +${labels.length - 3} more`;

const dateRangeText = (preset: DateRangePreset | undefined, from: string, to: string): string => {
    if (preset && preset !== 'custom') return DATE_RANGE_PRESET_LABELS[preset];
    if (from || to) return `${from || '…'} → ${to || '…'}`;
    return 'any';
};

// Empty or full-coverage selections render as "all" so unfiltered rows stay compact.
const listText = <T extends string>(values: readonly T[], labelOf: (v: T) => string, universe?: readonly T[]): string =>
    values.length === 0 || (universe !== undefined && universe.every(v => values.includes(v)))
        ? 'all'
        : joinLabels(values.map(labelOf));

const memberName = (profile: UserProfile): string => profile.displayName || profile.email || profile.uid;

const memberText = (ids: string[], memberById: ReadonlyMap<string, UserProfile>): string =>
    ids.length === 0
        ? 'all'
        : joinLabels(ids.map(id => {
            const profile = memberById.get(id);
            return profile ? memberName(profile) : id;
        }));

// Avatar cluster for member lists — same UserIconCollection pattern as the
// kanban action cards; each avatar's title shows the member's display name.
const memberNode = (ids: string[], memberById: ReadonlyMap<string, UserProfile>): ReactNode => {
    if (ids.length === 0) return 'all';
    const users = ids
        .map(id => memberById.get(id))
        .filter((u): u is UserProfile => Boolean(u));
    if (users.length === 0) return 'all';
    return <UserIconCollection users={users} size={20} maxIcons={3} fontSize={11} align="start" />;
};

// Flattened, human-readable view of every filter dimension — shared by the
// "non-default filters" listing (create) and old -> new diffs (update).
const getFilterDimensions = (filters: DiagramFilters, memberById: ReadonlyMap<string, UserProfile>): FilterDimension[] => [
    { key: 'deadline', label: 'Deadline', text: dateRangeText(filters.deadlinePreset, filters.deadlineFrom, filters.deadlineTo) },
    { key: 'created', label: 'Created', text: dateRangeText(filters.createdPreset, filters.createdFrom, filters.createdTo) },
    { key: 'statuses', label: 'Statuses', text: listText(filters.statuses, s => STATUS_LABELS[s], TASK_STATUSES) },
    { key: 'priorities', label: 'Priorities', text: listText(filters.priorities, p => PRIORITY_LABELS[p], ALL_PRIORITIES) },
    { key: 'members', label: 'Members', text: memberText(filters.memberIds, memberById) },
    { key: 'unassigned', label: 'Unassigned', text: filters.includeUnassigned ? 'included' : 'excluded' },
    { key: 'types', label: 'Types', text: listText(filters.types, capitalizeLabel, TASK_TYPES) },
    { key: 'categories', label: 'Categories', text: listText(filters.categories, capitalizeLabel, TASK_CATEGORIES) },
    { key: 'noType', label: 'No type', text: filters.includeNoType ? 'included' : 'excluded' },
    { key: 'noCategory', label: 'No category', text: filters.includeNoCategory ? 'included' : 'excluded' },
    { key: 'noPriority', label: 'No priority', text: filters.includeNoPriority ? 'included' : 'excluded' },
    { key: 'noDeadline', label: 'No deadline', text: filters.includeNoDeadline ? 'included' : 'excluded' },
];

const metricLabel = (metric: DiagramConfig["metric"]): string => METRIC_LABELS[metric] ?? metric;

// "__new__" resolves to the first batch-created diagram — same as the executor.
const diagramLabel = (id: string, ctx: AnalyticActionDescribeContext): string =>
    id === ANALYTIC_NEW_DIAGRAM_REF
        ? ctx.pendingCreateNames?.[0] ?? 'New diagram'
        : ctx.diagramById.get(id)?.name ?? id;

const renderLines = (lines: ReactNode[]): ReactNode => (
    <>
        {lines.map((line, i) => (
            <div key={i} style={i > 0 ? { marginTop: 2 } : undefined}>{line}</div>
        ))}
    </>
);

// Member dimensions render avatars instead of a plain name list.
const dimensionLine = (d: FilterDimension, filters: DiagramFilters, memberById: ReadonlyMap<string, UserProfile>): ReactNode =>
    d.key === 'members'
        ? <>{d.label}: {memberNode(filters.memberIds, memberById)}</>
        : `${d.label}: ${d.text}`;

// Lines for filter dims that differ from DEFAULT_DIAGRAM_FILTERS.
const pushActiveFilterLines = (lines: ReactNode[], filters: DiagramFilters, memberById: ReadonlyMap<string, UserProfile>): void => {
    const defaultTexts = new Map(
        getFilterDimensions(DEFAULT_DIAGRAM_FILTERS, memberById).map(d => [d.key, d.text])
    );
    getFilterDimensions(filters, memberById)
        .filter(d => d.text !== defaultTexts.get(d.key))
        .forEach(d => lines.push(dimensionLine(d, filters, memberById)));
};

const describeCreate = (
    action: Extract<AnalyticChatAction, { type: AnalyticChatActionType.CREATE_DIAGRAM }>,
    ctx: AnalyticActionDescribeContext
): ReactNode => {
    const { payload } = action;
    const lines: ReactNode[] = [
        `Name: "${payload.name}"`,
        `Chart: ${payload.chartType}`,
        `Metric: ${metricLabel(payload.metric)}`,
    ];
    if (payload.filters) pushActiveFilterLines(lines, payload.filters, ctx.memberById);
    if (payload.defaultVisible === false) lines.push('Visible by default: no');
    return renderLines(lines);
};

const describeUpdate = (
    action: Extract<AnalyticChatAction, { type: AnalyticChatActionType.UPDATE_DIAGRAM }>,
    ctx: AnalyticActionDescribeContext
): ReactNode => {
    const { payload } = action;
    const existing = ctx.diagramById.get(payload.diagramId);
    const lines: ReactNode[] = [`Diagram: "${diagramLabel(payload.diagramId, ctx)}"`];
    if (!existing) {
        if (payload.diagramId === ANALYTIC_NEW_DIAGRAM_REF) {
            // References a diagram created earlier in this batch — no base to
            // diff against, so show the patch fields as absolute values.
            if (payload.name) lines.push(`Name: "${payload.name}"`);
            if (payload.chartType) lines.push(`Chart: ${payload.chartType}`);
            if (payload.metric) lines.push(`Metric: ${metricLabel(payload.metric)}`);
            if (payload.defaultVisible !== undefined) {
                lines.push(`Visible by default: ${payload.defaultVisible ? 'yes' : 'no'}`);
            }
            // A partial filters patch has no full filter set to describe — skip it.
        } else {
            lines.push('(diagram not found in the current list)');
        }
        return renderLines(lines);
    }

    if (payload.name !== undefined && payload.name !== existing.name) {
        lines.push(`Name: "${existing.name}" -> "${payload.name}"`);
    }
    if (payload.chartType !== undefined && payload.chartType !== existing.chartType) {
        lines.push(`Chart: ${existing.chartType} -> ${payload.chartType}`);
    }
    if (payload.metric !== undefined && payload.metric !== existing.metric) {
        lines.push(`Metric: ${metricLabel(existing.metric)} -> ${metricLabel(payload.metric)}`);
    }
    if (payload.defaultVisible !== undefined && payload.defaultVisible !== existing.defaultVisible) {
        lines.push(`Visible by default: ${existing.defaultVisible ? 'yes' : 'no'} -> ${payload.defaultVisible ? 'yes' : 'no'}`);
    }
    if (payload.filters) {
        // Diff the merged+normalized result so preset-driven date clearing shows up.
        const merged = normalizeDiagramFilters({ ...existing.filters, ...payload.filters });
        const oldDims = new Map(getFilterDimensions(existing.filters, ctx.memberById).map(d => [d.key, d.text]));
        getFilterDimensions(merged, ctx.memberById)
            .filter(d => oldDims.get(d.key) !== d.text)
            .forEach(d => lines.push(
                d.key === 'members'
                    ? <>{d.label}: {memberNode(existing.filters.memberIds, ctx.memberById)} → {memberNode(merged.memberIds, ctx.memberById)}</>
                    : `${d.label}: ${oldDims.get(d.key) ?? 'any'} -> ${d.text}`
            ));
    }
    return renderLines(lines);
};

const describeDelete = (
    action: Extract<AnalyticChatAction, { type: AnalyticChatActionType.DELETE_DIAGRAM }>,
    ctx: AnalyticActionDescribeContext
): string =>
    `Diagram: "${diagramLabel(action.payload.diagramId, ctx)}"\nThis action is permanent.`;

const describeReorder = (
    action: Extract<AnalyticChatAction, { type: AnalyticChatActionType.REORDER_DIAGRAMS }>,
    ctx: AnalyticActionDescribeContext
): string => {
    // Mirrors the executor: the first "__new__" slot expands to every pending
    // create (in order); later sentinels dedupe to nothing. Duplicate create
    // names get an ordinal so they stay distinguishable.
    const createNames = ctx.pendingCreateNames ?? [];
    const createLabels = createNames.map((name, i) =>
        createNames.filter(n => n === name).length > 1 ? `${name} #${i + 1}` : name
    );
    const ordered: string[] = [];
    const placed = new Set<string>();
    let createsInserted = false;
    for (const id of action.payload.diagramIds) {
        if (id === ANALYTIC_NEW_DIAGRAM_REF) {
            if (!createsInserted) {
                ordered.push(...createLabels);
                createsInserted = true;
            }
            continue;
        }
        if (placed.has(id)) continue;
        placed.add(id);
        ordered.push(diagramLabel(id, ctx));
    }
    // No sentinel: batch-created diagrams keep their default last position.
    if (!createsInserted) ordered.push(...createLabels);
    const shown = ordered.slice(0, 4).join(' → ');
    const suffix = ordered.length > 4 ? ` → +${ordered.length - 4} more` : '';
    return `New order (${ordered.length}):\n${shown}${suffix}`;
};

const describeToggle = (
    action: Extract<AnalyticChatAction, { type: AnalyticChatActionType.TOGGLE_DIAGRAM_VISIBILITY }>,
    ctx: AnalyticActionDescribeContext
): string => {
    const { diagramId, visible } = action.payload;
    const existing = ctx.diagramById.get(diagramId);
    const currentlyVisible = existing
        ? Boolean(existing.defaultVisible) && !ctx.hiddenIds.includes(diagramId)
        : !visible;
    return `Diagram: "${diagramLabel(diagramId, ctx)}"\n${currentlyVisible ? 'Visible' : 'Hidden'} -> ${visible ? 'Visible' : 'Hidden'}`;
};

// Multi-line, human-readable description of one validated action for the
// preview card. All ids are resolved to names when the context knows them.
export const describeAnalyticAction = (
    action: AnalyticChatAction,
    ctx: AnalyticActionDescribeContext
): ReactNode => {
    switch (action.type) {
        case AnalyticChatActionType.CREATE_DIAGRAM:
            return describeCreate(action, ctx);
        case AnalyticChatActionType.UPDATE_DIAGRAM:
            return describeUpdate(action, ctx);
        case AnalyticChatActionType.DELETE_DIAGRAM:
            return describeDelete(action, ctx);
        case AnalyticChatActionType.REORDER_DIAGRAMS:
            return describeReorder(action, ctx);
        case AnalyticChatActionType.TOGGLE_DIAGRAM_VISIBILITY:
            return describeToggle(action, ctx);
    }
};
