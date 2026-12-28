import { CSSProperties, useMemo } from "react";
import { DragDropContext, Draggable, Droppable, DropResult } from "@hello-pangea/dnd";
import { Eye, EyeOff, GripVertical, X } from "lucide-react";
import { DiagramConfig } from "../../types/projectAnalytics";
import { METRIC_LABELS } from "../../constants/projectAnalytics";
import { HighlightColor, Theme } from "../../types/user";
import { useProfileStore } from "../../store/profileStore";
import styles from "./DiagramsPanel.module.css";

interface DiagramsPanelProps {
    diagrams: DiagramConfig[];
    hiddenIds: string[];
    onReorder: (orderedIds: string[]) => void;
    onToggleVisibility: (id: string) => void;
    onClose: () => void;
}


const DiagramsPanel = ({ diagrams, hiddenIds, onReorder, onToggleVisibility, onClose }: DiagramsPanelProps) => {
    const hiddenSet = useMemo(() => new Set(hiddenIds), [hiddenIds]);
    const profile = useProfileStore((state) => state.profile);
    // Same surface as AnalyticChat so switching panels causes no visual jump.
    const panelStyle = {
        "--accent": `var(--color-${profile?.highlightColor ?? HighlightColor.Purple})`,
        backgroundColor: profile?.theme === Theme.Black ? "#1e1e1e" : "#ffffff",
    } as CSSProperties;

    const handleDragEnd = (result: DropResult) => {
        const { destination, source } = result;
        if (!destination || destination.index === source.index) return;
        const next = [...diagrams];
        const [moved] = next.splice(source.index, 1);
        next.splice(destination.index, 0, moved);
        onReorder(next.map(d => d.id));
    };

    return (
        <>
            <div className={styles.backdrop} onClick={onClose} />
            <aside className={styles.panel} style={panelStyle} role="dialog" aria-label="Diagram layout settings">
                <header className={styles.header}>
                    <h3 className={styles.title}>Diagrams</h3>
                    <button type="button" className={styles.closeButton} onClick={onClose} aria-label="Close diagrams panel">
                        <X size={18} />
                    </button>
                </header>
                <DragDropContext onDragEnd={handleDragEnd}>
                    <Droppable droppableId="project-diagrams">
                        {(provided) => (
                            <ul ref={provided.innerRef} {...provided.droppableProps} className={styles.list}>
                                {diagrams.map((diagram, index) => {
                                    const visible = diagram.defaultVisible && !hiddenSet.has(diagram.id);
                                    return (
                                        <Draggable key={diagram.id} draggableId={diagram.id} index={index}>
                                            {(dragProvided, dragSnapshot) => (
                                                <li
                                                    ref={dragProvided.innerRef}
                                                    {...dragProvided.draggableProps}
                                                    {...dragProvided.dragHandleProps}
                                                    className={`${styles.row} ${dragSnapshot.isDragging ? styles.rowDragging : ""} ${visible ? "" : styles.rowHidden}`}
                                                    style={dragProvided.draggableProps.style}
                                                >
                                                    <span className={styles.dragHandle} aria-hidden="true">
                                                        <GripVertical size={16} />
                                                    </span>
                                                    <div className={styles.rowText}>
                                                        <span className={styles.rowName}>{diagram.name}</span>
                                                        <span className={styles.rowMetric}>{METRIC_LABELS[diagram.metric]}</span>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        className={styles.eyeButton}
                                                        onPointerDown={(e) => e.stopPropagation()}
                                                        onMouseDown={(e) => e.stopPropagation()}
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            onToggleVisibility(diagram.id);
                                                        }}
                                                        aria-label={visible ? `Hide ${diagram.name}` : `Show ${diagram.name}`}
                                                        title={visible ? "Hide diagram" : "Show diagram"}
                                                    >
                                                        {visible ? <Eye size={17} /> : <EyeOff size={17} />}
                                                    </button>
                                                </li>
                                            )}
                                        </Draggable>
                                    );
                                })}
                                {provided.placeholder}
                            </ul>
                        )}
                    </Droppable>
                </DragDropContext>
                {diagrams.length === 0 && <p className={styles.empty}>No diagrams yet.</p>}
            </aside>
        </>
    );
};

export default DiagramsPanel;
