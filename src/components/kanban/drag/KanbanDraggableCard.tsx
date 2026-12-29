import React, {memo} from "react";
import {Draggable} from '@hello-pangea/dnd';
import {Task} from '../../../types/task';
import { BlockerStats } from "../../../utils/taskDependencies";
import KanbanCard from '../kanbanCard/KanbanCard';

type KanbanDraggableCardProps = {
    task: Task;
    index: number;
    blockers?: BlockerStats;
    handleOnTaskClick: (task: Task) => void;
};

const KanbanDraggableCard: React.FC<KanbanDraggableCardProps> = ({task, index, blockers, handleOnTaskClick}) => (
    <Draggable draggableId={task.id.toString()} index={index}>
        {(provided) => (
            <div
                ref={provided.innerRef}
                {...provided.draggableProps}
                {...provided.dragHandleProps}
                className={"w-full"}
            >
                <KanbanCard task={task} blockers={blockers} handleOnTaskClick={handleOnTaskClick}/>
            </div>
        )}
    </Draggable>
);

KanbanDraggableCard.displayName = "KanbanDraggableCard";

export default memo(KanbanDraggableCard);
