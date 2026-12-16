import { memo, useState } from "react";
import { LayoutDashboard, Plus } from "lucide-react";
import {
    createDefaultDiagrams, createDiagramId, DEFAULT_DIAGRAM_FILTERS, DiagramConfig,
} from "../../types/projectAnalytics";
import { Task } from "../../types/task";
import { useProjectUsers } from "../../hooks/project/useProjectUsers";
import { useProfileStore } from "../../store/profileStore";
import { useProjectControlStore } from "../../store/projectControlStore";
import { useAIChatStore } from "../../store/aiChatStore";
import { FAB } from "../../ui";
import DiagramCard from "./DiagramCard";
import DiagramSettingsModal from "./DiagramSettingsModal";
import styles from "./ProjectAnalytics.module.css";

interface ProjectAnalyticsProps {
    tasks: Task[];
    memberIds: string[];
    onBack: () => void;
}

const ProjectAnalytics = ({ tasks, memberIds, onBack }: ProjectAnalyticsProps) => {
    const [diagrams, setDiagrams] = useState<DiagramConfig[]>(() => createDefaultDiagrams());
    const [editingDiagramId, setEditingDiagramId] = useState<string | null>(null);
    const [newDiagram, setNewDiagram] = useState<DiagramConfig | null>(null);
    const { data: projectUsers } = useProjectUsers(memberIds);
    const theme = useProfileStore((state) => state.profile?.theme);
    const isRightPanelActive = useProjectControlStore((state) => state.isRightPanelActive);
    const isAIChatOpened = useAIChatStore((state) => state.isAIChatOpened);

    const visibleDiagrams = diagrams.filter(d => d.defaultVisible);
    const editingDiagram = diagrams.find(d => d.id === editingDiagramId) ?? null;
    const modalDiagram = editingDiagram ?? newDiagram;
    const isCreateMode = editingDiagram === null && newDiagram !== null;

    const closeModal = () => {
        setEditingDiagramId(null);
        setNewDiagram(null);
    };

    const handleSaveDiagram = (updated: DiagramConfig) => {
        if (isCreateMode) {
            setDiagrams(prev => [...prev, updated]);
        } else {
            setDiagrams(prev => prev.map(d => (d.id === updated.id ? updated : d)));
        }
        closeModal();
    };

    const handleDeleteDiagram = (id: string) => {
        setDiagrams(prev => prev.filter(d => d.id !== id));
        closeModal();
    };

    const handleAddDiagram = () => {
        setEditingDiagramId(null);
        setNewDiagram({
            id: createDiagramId(),
            name: "New Diagram",
            chartType: "bar",
            metric: "status",
            filters: { ...DEFAULT_DIAGRAM_FILTERS },
            defaultVisible: true,
            createdAt: Date.now(),
        });
    };

    return (
        <div className={styles.container}>
            {visibleDiagrams.length === 0 ? (
                <p className={styles.empty}>No diagrams to display.</p>
            ) : (
                <div className={styles.grid}>
                    {visibleDiagrams.map(diagram => (
                        <DiagramCard
                            key={diagram.id}
                            diagram={diagram}
                            tasks={tasks}
                            members={projectUsers ?? []}
                            onOpenSettings={() => { setNewDiagram(null); setEditingDiagramId(diagram.id); }}
                        />
                    ))}
                </div>
            )}
            {modalDiagram && (
                <DiagramSettingsModal
                    key={modalDiagram.id}
                    diagram={modalDiagram}
                    mode={isCreateMode ? "create" : "edit"}
                    tasks={tasks}
                    members={projectUsers ?? []}
                    onSave={handleSaveDiagram}
                    onDelete={() => handleDeleteDiagram(modalDiagram.id)}
                    onClose={closeModal}
                />
            )}
            <div className={`${styles.fabGroup} ${isRightPanelActive ? styles.panelOpen : ""} ${isAIChatOpened ? styles.aiChatOpen : ""}`}>
                <FAB style={{ position: "static" }} onClick={onBack} title="Back to board" aria-label="Back to board">
                    <LayoutDashboard size={30} color={theme} />
                </FAB>
                <FAB style={{ position: "static" }} onClick={handleAddDiagram} title="Add diagram" aria-label="Add diagram">
                    <Plus size={32} color={theme} />
                </FAB>
            </div>
        </div>
    );
};

export default memo(ProjectAnalytics);
