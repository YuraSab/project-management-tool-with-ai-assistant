import { memo, useEffect, useMemo, useRef, useState } from "react";
import { LayoutDashboard, Plus, Settings2 } from "lucide-react";
import {
    createDefaultDiagrams, createDiagramId, DEFAULT_DIAGRAM_FILTERS,
    DiagramConfig, DiagramUserPreferences,
} from "../../types/projectAnalytics";
import { Task } from "../../types/task";
import { useProjectUsers } from "../../hooks/project/useProjectUsers";
import { useProfileStore } from "../../store/profileStore";
import { useProjectControlStore } from "../../store/projectControlStore";
import { useAIChatStore } from "../../store/aiChatStore";
import { FAB } from "../../ui";
import Loader from "../loader/Loader";
import { getProjectDiagrams, saveProjectDiagrams } from "../../services/diagramService";
import { loadDiagramPreferences, saveDiagramPreferences } from "../../utils/diagramPreferences";
import DiagramCard from "./DiagramCard";
import DiagramSettingsModal from "./DiagramSettingsModal";
import DiagramsPanel from "./DiagramsPanel";
import styles from "./ProjectAnalytics.module.css";

interface ProjectAnalyticsProps {
    projectId: string;
    userId: string;
    tasks: Task[];
    memberIds: string[];
    onBack: () => void;
}

const EMPTY_PREFS: DiagramUserPreferences = { orderedIds: [], hiddenIds: [] };

const ProjectAnalytics = ({ projectId, userId, tasks, memberIds, onBack }: ProjectAnalyticsProps) => {
    const [diagrams, setDiagrams] = useState<DiagramConfig[] | null>(null);
    const [prefs, setPrefs] = useState<DiagramUserPreferences>(EMPTY_PREFS);
    const [editingDiagramId, setEditingDiagramId] = useState<string | null>(null);
    const [newDiagram, setNewDiagram] = useState<DiagramConfig | null>(null);
    const [isPanelOpen, setIsPanelOpen] = useState(false);
    const { data: projectUsers } = useProjectUsers(memberIds);
    const theme = useProfileStore((state) => state.profile?.theme);
    const isRightPanelActive = useProjectControlStore((state) => state.isRightPanelActive);
    const isAIChatOpened = useAIChatStore((state) => state.isAIChatOpened);
    const lastSavedRef = useRef("");

    // ======== LOAD DIAGRAMS (FIRESTORE) + LAYOUT PREFS (LOCALSTORAGE) ========
    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const saved = await getProjectDiagrams(projectId);
                const base = saved && saved.length > 0 ? saved : createDefaultDiagrams();
                if (cancelled) return;
                lastSavedRef.current = JSON.stringify(base);
                setDiagrams(base);
                setPrefs(loadDiagramPreferences(userId, projectId) ?? EMPTY_PREFS);
                if (!saved || saved.length === 0) {
                    void saveProjectDiagrams(projectId, base).catch(() => undefined);
                }
            } catch {
                if (!cancelled) setDiagrams(createDefaultDiagrams());
            }
        })();
        return () => { cancelled = true; };
    }, [projectId, userId]);

    // ======== PERSIST DIAGRAM CONFIGS TO FIRESTORE (DEBOUNCED) ========
    useEffect(() => {
        if (!diagrams) return;
        const serialized = JSON.stringify(diagrams);
        if (serialized === lastSavedRef.current) return;
        lastSavedRef.current = serialized;
        const timer = setTimeout(() => {
            void saveProjectDiagrams(projectId, diagrams).catch(() => undefined);
        }, 600);
        return () => clearTimeout(timer);
    }, [diagrams, projectId]);

    // ======== PERSIST LAYOUT PREFS TO LOCALSTORAGE ========
    const prefsLoadedRef = useRef(false);
    useEffect(() => {
        if (!prefsLoadedRef.current) {
            prefsLoadedRef.current = true;
            return;
        }
        saveDiagramPreferences(userId, projectId, prefs);
    }, [prefs, userId, projectId]);

    const orderedDiagrams = useMemo(() => {
        if (!diagrams) return [];
        const orderIndex = new Map(prefs.orderedIds.map((id, index) => [id, index]));
        return [...diagrams].sort((a, b) =>
            (orderIndex.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (orderIndex.get(b.id) ?? Number.MAX_SAFE_INTEGER)
        );
    }, [diagrams, prefs.orderedIds]);

    const hiddenSet = useMemo(() => new Set(prefs.hiddenIds), [prefs.hiddenIds]);
    const visibleDiagrams = useMemo(
        () => orderedDiagrams.filter(d => d.defaultVisible && !hiddenSet.has(d.id)),
        [orderedDiagrams, hiddenSet]
    );

    const editingDiagram = diagrams?.find(d => d.id === editingDiagramId) ?? null;
    const modalDiagram = editingDiagram ?? newDiagram;
    const isCreateMode = editingDiagram === null && newDiagram !== null;

    const closeModal = () => {
        setEditingDiagramId(null);
        setNewDiagram(null);
    };

    const handleSaveDiagram = (updated: DiagramConfig) => {
        if (isCreateMode) {
            setDiagrams(prev => (prev ? [...prev, updated] : [updated]));
        } else {
            setDiagrams(prev => prev?.map(d => (d.id === updated.id ? updated : d)) ?? null);
        }
        closeModal();
    };

    const handleDeleteDiagram = (id: string) => {
        setDiagrams(prev => prev?.filter(d => d.id !== id) ?? null);
        setPrefs(prev => ({
            ...prev,
            orderedIds: prev.orderedIds.filter(oid => oid !== id),
            hiddenIds: prev.hiddenIds.filter(hid => hid !== id),
        }));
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

    const handleReorder = (orderedIds: string[]) => {
        setPrefs(prev => ({ ...prev, orderedIds }));
    };

    const handleToggleVisibility = (id: string) => {
        setPrefs(prev => {
            const isHidden = prev.hiddenIds.includes(id);
            return {
                ...prev,
                hiddenIds: isHidden ? prev.hiddenIds.filter(hid => hid !== id) : [...prev.hiddenIds, id],
            };
        });
    };

    if (!diagrams) {
        return (
            <div className={styles.container}>
                <Loader label="Loading diagrams..." variant="section" />
            </div>
        );
    }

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
            {isPanelOpen && (
                <DiagramsPanel
                    diagrams={orderedDiagrams}
                    hiddenIds={prefs.hiddenIds}
                    onReorder={handleReorder}
                    onToggleVisibility={handleToggleVisibility}
                    onClose={() => setIsPanelOpen(false)}
                />
            )}
            <div className={`${styles.fabGroup} ${isRightPanelActive ? styles.panelOpen : ""} ${isAIChatOpened ? styles.aiChatOpen : ""}`}>
                <FAB style={{ position: "static" }} onClick={onBack} title="Back to board" aria-label="Back to board">
                    <LayoutDashboard size={30} color={theme} />
                </FAB>
                <FAB
                    style={{ position: "static", backgroundColor: isPanelOpen ? "#10b981" : undefined }}
                    onClick={() => setIsPanelOpen(!isPanelOpen)}
                    title="Diagrams panel"
                    aria-label="Diagrams panel"
                >
                    <Settings2 size={30} color={theme} />
                </FAB>
                <FAB style={{ position: "static" }} onClick={handleAddDiagram} title="Add diagram" aria-label="Add diagram">
                    <Plus size={32} color={theme} />
                </FAB>
            </div>
        </div>
    );
};

export default memo(ProjectAnalytics);
