import React, {memo} from "react";
import {Draggable} from '@hello-pangea/dnd';
import {Task} from '../../../types/task';
import { BlockerStats } from "../../../utils/taskDependencies";
import KanbanCard from '../kanbanCard/KanbanCard';
import type { CardHighlight } from '../kanbanCard/KanbanCard';

type KanbanDraggableCardProps = {
    task: Task;
    index: number;
    blockers?: BlockerStats;
    highlight?: CardHighlight;
    dimmed?: boolean;
    isPicking?: boolean;
    isDragDisabled?: boolean;
    handleOnTaskClick: (task: Task) => void;
};

const KanbanDraggableCard: React.FC<KanbanDraggableCardProps> = ({task, index, blockers, highlight, dimmed, isPicking, isDragDisabled, handleOnTaskClick}) => (
    <Draggable draggableId={task.id.toString()} index={index} isDragDisabled={isDragDisabled}>
        {(provided) => (
            <div
                ref={provided.innerRef}
                {...provided.draggableProps}
                {...provided.dragHandleProps}
                className={"w-full"}
            >
                <KanbanCard task={task} blockers={blockers} highlight={highlight} dimmed={dimmed} isPicking={isPicking} handleOnTaskClick={handleOnTaskClick}/>
            </div>
        )}
    </Draggable>
);

KanbanDraggableCard.displayName = "KanbanDraggableCard";

export default memo(KanbanDraggableCard);
