import React, {memo, useCallback, useEffect, useMemo, useRef} from "react";
import { useShallow } from "zustand/react/shallow";
import { DragDropContext, DropResult } from "@hello-pangea/dnd";
import { Task, TASK_STATUSES, TaskFilters, TaskStatus } from "../../../types/task";
import { getFilteredTasks, getSortedTasks } from "../../../utils/controlPanel";
import { BlockerStats, getBlockerStats, getTaskBlockers, wouldCreateBlockCycle } from "../../../utils/taskDependencies";
import { toast } from "../../../utils/toaster.ts";
import { useTasks } from "../../../hooks/task/useTasks";
import { useUpdateTask } from "../../../hooks/task/useUpdateTask";
import { useProfileStore } from "../../../store/profileStore";
import { useProjectControlStore } from "../../../store/projectControlStore";
import KanbanColumn from "../kanbanColumn/KanbanColumn";
import type { CardHighlight } from "../kanbanCard/KanbanCard";
import styles from "./KanbanBoard.module.css";

interface KanbanBoardProps { projectId: string }

interface TaskCounter {
    total: number, 
    own: number,
}

export interface Column {
    id: TaskStatus, 
    title: string, 
    tasks: Task[], 
    headerClass: string, 
    counts: TaskCounter,
}

const KanbanBoard: React.FC<KanbanBoardProps> = ({ projectId }) => {
    const ownId = useProfileStore((state) => state.profile?.uid);
    const { data: projectTasks, isPending } = useTasks(projectId || '', ownId || '');
    const taskUpdateMutation = useUpdateTask(projectId, ownId || '');

    const filters = useProjectControlStore(useShallow(state => ({
        users: state.usersFilter,
        status: state.statusFilter, priority: state.priorityFilter,
        noPriority: state.showNoPriorityTasks,
        start: state.startDateFilter, end: state.endDateFilter,
        createdFrom: state.createdFromFilter, createdTo: state.createdToFilter,
        sortValue: state.sortValue,
        searchTermFilter: state.searchTermFilter,
        isInitialLoad: state.isInitialLoad,
        unassignedTasks: state.showUnassignedTasks,
        showTaskCounter: state.showTaskCounter,
        typesFilter: state.typesFilter, categoriesFilter: state.categoriesFilter
    })));

    const showDeclined = useProjectControlStore((state) => state.showDeclined);
    const selectedTask = useProjectControlStore((state) => state.selectedTask);
    const isPickingBlockers = useProjectControlStore((state) => state.isPickingBlockers);
    const pickedBlockerIds = useProjectControlStore((state) => state.pickedBlockerIds);
    const setPickedBlockerIds = useProjectControlStore((state) => state.setPickedBlockerIds);
    const blockerFocus = useProjectControlStore((state) => state.blockerFocus);

    const boardRef = useRef<HTMLDivElement>(null);

    const handleDragEnd = useCallback(async (result: DropResult): Promise<void> => {
        if (isPickingBlockers) return; // DnD is paused while picking blockers on the board
        const {destination, draggableId} = result;
        if (!destination || !projectTasks) return; // if drop happened outer columns
        const selectedTask = projectTasks?.find(t => t.id === draggableId);
        if (!selectedTask) return;
        // If the status hasn't changed, don't hit the database unnecessarily
        if (destination.droppableId === selectedTask.status) return;
        taskUpdateMutation.mutate({
            id: selectedTask.id,
            status: destination.droppableId as TaskStatus
        });
    }, [projectTasks, taskUpdateMutation, isPickingBlockers]);

    const filteredTasks: Record<TaskStatus, Task[]> = useMemo(() => {
        if (!projectTasks) return { todo: [], in_progress: [], done: [], declined: [] };

        const currentFilters = {
            users: filters.users,
            start: filters.start, end: filters.end,
            createdFrom: filters.createdFrom, createdTo: filters.createdTo,
            priority: filters.priority, noPriority: filters.noPriority,
            searchTerm: filters.searchTermFilter,
            isInitialLoad: filters.isInitialLoad,
            unassignedTasks: filters.unassignedTasks,
            types: filters.typesFilter, categories: filters.categoriesFilter,
        } as unknown as TaskFilters;

        const processTasks = (status: TaskStatus) => {
            const filtered = getFilteredTasks(projectTasks, status, currentFilters);
            return getSortedTasks(filtered, filters.sortValue);
        };

        return {
            todo: processTasks('todo'),
            in_progress: processTasks('in_progress'),
            done: processTasks('done'),
            declined: processTasks('declined'),
        };
    }, [projectTasks, filters.users, filters.start, filters.end, filters.createdFrom, filters.createdTo, filters.priority, filters.sortValue, filters.searchTermFilter, filters.isInitialLoad, filters.unassignedTasks, filters.noPriority, filters.typesFilter, filters.categoriesFilter]);

    // Computed over ALL project tasks (not filtered ones) so badges stay
    // correct even when a blocker is hidden by filters.
    const blockerStats = useMemo(() => {
        const stats = new Map<string, BlockerStats>();
        projectTasks?.forEach((task) => {
            const taskStats = getBlockerStats(projectTasks, task);
            if (taskStats.total > 0) stats.set(task.id, taskStats);
        });
        return stats;
    }, [projectTasks]);

    const taskCounter = useMemo(() => {
        return TASK_STATUSES.reduce((acc, status) => {
            acc[status] = {
                total: filteredTasks[status].length,
                own: filteredTasks[status].filter((t) => ownId && t.assignedMembers?.includes(ownId)).length,
            };
            return acc;
        }, {} as Record<TaskStatus, TaskCounter>);
    }, [filteredTasks, ownId]);

    const shouldShowColumn = useCallback((status: TaskStatus): boolean => {
        return filters.status.length === 0 || filters.status.includes(status);
    }, [filters.status]);

    // Card highlight map while TaskEdit is open: the edited task plus its
    // blockers (active vs resolved by status), or pick targets while picking.
    const cardHighlights = useMemo(() => {
        const map = new Map<string, CardHighlight>();
        if (!selectedTask) return map;
        if (isPickingBlockers) {
            map.set(selectedTask.id, 'pickTarget');
            pickedBlockerIds.forEach((id) => map.set(id, 'pickSelected'));
            return map;
        }
        map.set(selectedTask.id, 'selected');
        const tasksById = new Map((projectTasks ?? []).map((t) => [t.id, t]));
        getTaskBlockers(selectedTask).forEach((id) => {
            map.set(id, tasksById.get(id)?.status === 'done' ? 'blockerResolved' : 'blockerActive');
        });
        return map;
    }, [selectedTask, isPickingBlockers, pickedBlockerIds, projectTasks]);

    const dimUnrelated = selectedTask !== null;

    // Pick mode: clicking a card toggles it as a blocker of the edited task.
    const handlePickTask = useCallback((task: Task) => {
        if (!selectedTask || !projectTasks) return;
        if (task.id === selectedTask.id) {
            toast.warning("A task can't block itself");
            return;
        }
        if (wouldCreateBlockCycle(projectTasks, selectedTask.id, task.id)) {
            toast.warning("Can't add this blocker: it would create a dependency cycle");
            return;
        }
        setPickedBlockerIds(
            pickedBlockerIds.includes(task.id)
                ? pickedBlockerIds.filter((id) => id !== task.id)
                : [...pickedBlockerIds, task.id]
        );
    }, [selectedTask, projectTasks, pickedBlockerIds, setPickedBlockerIds]);

    // "Locate blocker" from TaskEdit: scroll the card into view and pulse it.
    // blockerFocus is a fresh object per click so re-picking the same card retriggers.
    useEffect(() => {
        if (!blockerFocus) return;
        const el = boardRef.current?.querySelector<HTMLElement>(`[data-task-id="${CSS.escape(blockerFocus.taskId)}"]`);
        if (!el) return;
        el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
        el.animate(
            [
                { boxShadow: '0 0 0 3px rgba(59, 130, 246, 0.9), 0 4px 6px rgba(0, 0, 0, 0.1)' },
                { boxShadow: '0 0 0 12px rgba(59, 130, 246, 0)' },
            ],
            { duration: 900, easing: 'ease-out' }
        );
    }, [blockerFocus]);

    const columns: Column[] = useMemo(() => {
        if (showDeclined) return [
            { id: "declined" as TaskStatus, title: "Declined", tasks: filteredTasks.declined, headerClass: styles.declinedHeader, counts: taskCounter.declined } 
        ];

        return [
            { id: "todo" as TaskStatus, title: "Todo", tasks: filteredTasks.todo, headerClass: styles.todoHeader, counts: taskCounter.todo },
            { id: "in_progress" as TaskStatus, title: "In Progress", tasks: filteredTasks.in_progress, headerClass: styles.inProgressHeader, counts: taskCounter.in_progress },
            { id: "done" as TaskStatus, title: "Done", tasks: filteredTasks.done, headerClass: styles.doneHeader, counts: taskCounter.done },
        ];
    }, [filteredTasks, taskCounter, showDeclined]);

    return (
        <DragDropContext onDragEnd={handleDragEnd}>
            <div className={styles.kanbanBoard} ref={boardRef}>
                {columns.map((column) =>
                    (showDeclined || shouldShowColumn(column.id)) 
                        ? <KanbanColumn
                            key={column.id}
                            column={column}
                            isPending={isPending}
                            isSingleColumn={columns.length === 1}
                            blockerStats={blockerStats}
                            cardHighlights={cardHighlights}
                            dimUnrelated={dimUnrelated}
                            isPickingBlockers={isPickingBlockers}
                            onPickTask={handlePickTask}
                        />
                        : null
                )}
            </div>
        </DragDropContext>
    );
};

KanbanBoard.displayName = "KanbanBoard";

export default memo(KanbanBoard);