import { useShallow } from "zustand/shallow";
import { useProjectControlStore } from "../../../store/projectControlStore";
import { DroppableColumnBody } from "../drag/DroppableColumnBody";
import { switchRightPanelView } from "../../../utils/panelManager";
import KanbanDraggableCard from "../drag/KanbanDraggableCard";
import KanbanCardSkeleton from "../kanbanCard/KanbanCardSkeleton";
import { Column } from "../kanbanBoard/KanbanBoard";
import { BlockerStats } from "../../../utils/taskDependencies";
import styles from "./KanbanColumn.module.css";

interface KanbanColumnProps {
    column: Column,
    isPending: boolean,
    isSingleColumn: boolean,
    blockerStats: Map<string, BlockerStats>,
}

const KanbanColumn = ({ column, isPending, isSingleColumn, blockerStats }: KanbanColumnProps) => {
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
                    column.tasks.map((task, index) => (
                        <KanbanDraggableCard
                            key={task.id}
                            task={task}
                            index={index}
                            blockers={blockerStats.get(task.id)}
                            handleOnTaskClick={() => switchRightPanelView('editTask', task)}
                        />
                    ))
                )}
            </DroppableColumnBody>
        </div>
    );
}

export default KanbanColumn;