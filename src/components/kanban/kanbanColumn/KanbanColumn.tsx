import { useShallow } from "zustand/shallow";
import { Task } from "../../../types/task";
import { useProjectControlStore } from "../../../store/projectControlStore";
import { DroppableColumnBody } from "../drag/DroppableColumnBody";
import { switchRightPanelView } from "../../../utils/panelManager";
import KanbanDraggableCard from "../drag/KanbanDraggableCard";
import KanbanCardSkeleton from "../kanbanCard/KanbanCardSkeleton";
import { Column } from "../kanbanBoard/KanbanBoard";
import { BlockerStats } from "../../../utils/taskDependencies";
import type { CardHighlight } from "../kanbanCard/KanbanCard";
import styles from "./KanbanColumn.module.css";

interface KanbanColumnProps {
    column: Column,
    isPending: boolean,
    isSingleColumn: boolean,
    blockerStats: Map<string, BlockerStats>,
    cardHighlights: Map<string, CardHighlight>,
    dimUnrelated: boolean,
    isPickingBlockers: boolean,
    onPickTask: (task: Task) => void,
}

const KanbanColumn = ({ column, isPending, isSingleColumn, blockerStats, cardHighlights, dimUnrelated, isPickingBlockers, onPickTask }: KanbanColumnProps) => {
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
    const statuses = useProjectControlStore(useShallow(state => ({
        isLeftPanelActive: state.isLeftPanelActive, isRightPanelActive: state.isRightPanelActive,
    })));

    return (
        <div 
            key={column.id} 
            className={`${styles.columnWrapper} ${isSingleColumn ? styles.singleColumn : ""}`}
        >
            <div className={`${styles.columnHeader} ${column.headerClass}`}> {/* column header */}
                <span className={styles.columnTitle}>{column.title}</span>
                {filters.showTaskCounter && (
                    <span className={styles.counterBlock}>{column.counts.own}/{column.counts.total}</span>
                )}
            </div>
            <DroppableColumnBody droppableId={column.id}> {/* column body */}
                {isPending ? (
                    [...Array(3)].map((_, i) => (
                        <KanbanCardSkeleton key={i} isCompact={statuses.isLeftPanelActive && statuses.isRightPanelActive}/>
                    ))
                ) : (
                    column.tasks.map((task, index) => {
                        const highlight = cardHighlights.get(task.id);
                        return (
                            <KanbanDraggableCard
                                key={task.id}
                                task={task}
                                index={index}
                                blockers={blockerStats.get(task.id)}
                                highlight={highlight}
                                dimmed={dimUnrelated && !highlight}
                                isPicking={isPickingBlockers}
                                isDragDisabled={isPickingBlockers}
                                handleOnTaskClick={() => isPickingBlockers ? onPickTask(task) : switchRightPanelView('editTask', task)}
                            />
                        );
                    })
                )}
            </DroppableColumnBody>
        </div>
    );
}

export default KanbanColumn;
