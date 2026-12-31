import { memo, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChartColumnBig, Funnel, LayoutDashboard, ListFilter, Plus, Settings2, TriangleAlert } from "lucide-react";
import { AnalyticsView, DiagramConfig, DiagramUserPreferences } from "../../types/projectAnalytics";
import { createDefaultDiagrams, createDiagramId, DEFAULT_DIAGRAM_FILTERS } from "../../constants/projectAnalytics";
import { Task, TaskPriority, TaskStatus } from "../../types/task";
import { DEFAULT_RISK_FILTERS, RiskCategory, RiskFilterPrefs, RiskItem, RiskRuleConfig, RiskSeverity, RiskThresholds } from "../../types/risk";
import { RiskDraftPrompt, RiskTaskDraft } from "../../types/riskChat";
import { useProjectUsers } from "../../hooks/project/useProjectUsers";
import { useProjectControlStore } from "../../store/projectControlStore";
import { GeminiIcon } from "../../ui";
import { useAnalyticDiagramExecutor } from "../../hooks/project/useAnalyticDiagramExecutor";
import { createProjectDiagram, deleteProjectDiagram, getProjectDiagrams, saveProjectDiagrams, updateProjectDiagram } from "../../services/diagramService";
import { getDiagramPreferences, saveDiagramPreferences } from "../../localStorageServices/diagramPreferencesService";
import { toast } from "../../utils/toaster.ts";
import AnalyticsChartsView from "./AnalyticsChartsView";
import RisksAnalyticsView from "./RisksAnalyticsView";
import AnalyticsRightDock, { AnalyticsRightPanel } from "./AnalyticsRightDock";
import AnalyticsFabStack, { AnalyticsFabItem } from "./AnalyticsFabStack";
import { analyzeRisks, DEFAULT_RISK_THRESHOLDS } from "../../utils/riskAnalyzer";
import { getRiskThresholds, saveRiskThresholds } from "../../localStorageServices/riskThresholdsService";
import { getRiskFilters, saveRiskFilters } from "../../localStorageServices/riskFilterService";
import { formatDateForInput } from "../../utils/dateFormat";
import { useUpdateTask } from "../../hooks/task/useUpdateTask";
import { UpdateTaskPayload } from "../../services/taskService";
import styles from "./ProjectAnalytics.module.css";

interface ProjectAnalyticsProps {
    projectId: string;
    userId: string;
    tasks: Task[];
    memberIds: string[];
    // route-derived — /projects/:id/analytic vs /projects/:id/risks
    view: AnalyticsView;
}

const EMPTY_PREFS: DiagramUserPreferences = { order: [], hiddenIds: [] };

// View switching is routing now — panels close via the view-change effect below.
const ProjectAnalytics = ({ projectId, userId, tasks, memberIds, view }: ProjectAnalyticsProps) => {
    const navigate = useNavigate();
    const [diagrams, setDiagrams] = useState<DiagramConfig[] | null>(null);
    const [prefs, setPrefs] = useState<DiagramUserPreferences>(EMPTY_PREFS);
    const [prefsHydrated, setPrefsHydrated] = useState(false);
    const [editingDiagramId, setEditingDiagramId] = useState<string | null>(null);
    const [newDiagram, setNewDiagram] = useState<DiagramConfig | null>(null);
    // Single right panel at a time — mirrors switchRightPanelView exclusivity on the board.
    const [activeRightPanel, setActiveRightPanel] = useState<AnalyticsRightPanel | null>(null);
    const [riskThresholds, setRiskThresholds] = useState<RiskThresholds>(DEFAULT_RISK_THRESHOLDS);
    const [riskFilters, setRiskFilters] = useState<RiskFilterPrefs>(DEFAULT_RISK_FILTERS);
    // nonce-keyed so repeated Fix clicks on the same task still retrigger the prefill
    const [riskDraftPrompt, setRiskDraftPrompt] = useState<RiskDraftPrompt | null>(null);

    const selectedProject = useProjectControlStore((state) => state.selectedProject);

    const { data: projectUsers } = useProjectUsers(memberIds);
    const members = useMemo(() => projectUsers ?? [], [projectUsers]);
    const riskReport = useMemo(() => analyzeRisks(tasks, members, riskThresholds), [tasks, members, riskThresholds]);

    // ======== RISK THRESHOLDS (LOCALSTORAGE, PER USER+PROJECT) ========
    // Sync read on mount/project switch — merged with defaults inside the service.
    useEffect(() => {
        setRiskThresholds(getRiskThresholds(userId, projectId));
    }, [userId, projectId]);

    // Persist only after prefs hydration so the initial defaults can't clobber saved rules.
    useEffect(() => {
        if (!prefsHydrated) return;
        saveRiskThresholds(userId, projectId, riskThresholds);
    }, [riskThresholds, prefsHydrated, userId, projectId]);

    // ======== RISK FILTERS (LOCALSTORAGE, PER USER+PROJECT) ========
    useEffect(() => {
        setRiskFilters(getRiskFilters(userId, projectId));
    }, [userId, projectId]);

    useEffect(() => {
        if (!prefsHydrated) return;
        saveRiskFilters(userId, projectId, riskFilters);
    }, [riskFilters, prefsHydrated, userId, projectId]);

    const handleRiskRuleChange = (category: RiskCategory, patch: Partial<RiskRuleConfig>) => {
        setRiskThresholds(prev => ({ ...prev, [category]: { ...prev[category], ...patch } }));
    };

    const handleRiskRulesReset = () => setRiskThresholds(DEFAULT_RISK_THRESHOLDS);

    // keep at least one severity visible — an all-hidden view is useless
    const handleSeverityToggle = (severity: RiskSeverity) => {
        setRiskFilters(prev => {
            const hidden = prev.hiddenSeverities.includes(severity)
                ? prev.hiddenSeverities.filter(s => s !== severity)
                : [...prev.hiddenSeverities, severity];
            return hidden.length >= 3 ? prev : { ...prev, hiddenSeverities: hidden };
        });
    };

    const handleRiskFiltersReset = () => setRiskFilters(DEFAULT_RISK_FILTERS);

    // ======== LOAD DIAGRAMS (FIRESTORE) + LAYOUT PREFS (LOCALSTORAGE) ========
    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const saved = await getProjectDiagrams(projectId);
                const base = saved.length > 0 ? saved : createDefaultDiagrams();
                if (cancelled) return;
                
                setDiagrams(base);
                setPrefs(getDiagramPreferences(userId, projectId) ?? EMPTY_PREFS);
                if (saved.length === 0) {
                    void saveProjectDiagrams(projectId, base).catch(() => {
                        toast.error("Failed to save default diagrams")
                    });
                }
            } catch {
                if (cancelled) return;
                toast.error("Failed to load project diagrams");
                setDiagrams(createDefaultDiagrams());
                setPrefs(getDiagramPreferences(userId, projectId) ?? EMPTY_PREFS);
            } finally {
                if (!cancelled) setPrefsHydrated(true);
            }
        })();
        return () => { cancelled = true; };
    }, [projectId, userId]);

    // ======== PERSIST LAYOUT PREFS TO LOCALSTORAGE ========
    // Only writes after prefs have been hydrated from storage, so the initial
    // EMPTY_PREFS state can never clobber saved order/visibility on mount.
    useEffect(() => {
        if (!prefsHydrated) return;
        saveDiagramPreferences(userId, projectId, prefs);
    }, [prefs, prefsHydrated, userId, projectId]);

    const orderedDiagrams = useMemo(() => {
        if (!diagrams) return [];
        const orderIndex = new Map(prefs.order.map((id, index) => [id, index]));
        return [...diagrams].sort((a, b) =>
            (orderIndex.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (orderIndex.get(b.id) ?? Number.MAX_SAFE_INTEGER)
        );
    }, [diagrams, prefs.order]);

    const hiddenSet = useMemo(() => new Set(prefs.hiddenIds), [prefs.hiddenIds]);
    const visibleDiagrams = useMemo(
        () => orderedDiagrams.filter(d => d.defaultVisible && !hiddenSet.has(d.id))
    , [orderedDiagrams, hiddenSet]);

    const orderedDiagramIds = useMemo(() => orderedDiagrams.map(d => d.id), [orderedDiagrams]);

    const executeAnalyticAction = useAnalyticDiagramExecutor({
        projectId,
        diagrams: diagrams ?? [],
        orderedDiagramIds,
        setDiagrams,
        setPrefs,
    });

    const isAnalyticChatOpen = activeRightPanel === "analyticChat";
    const isPanelOpen = activeRightPanel === "diagrams" || activeRightPanel === "settings" || activeRightPanel === "riskThresholds" || activeRightPanel === "riskFilter";

    // Switching panels drops any unsaved diagram draft — same as closing the old modal.
    const toggleRightPanel = (panel: AnalyticsRightPanel) => {
        setActiveRightPanel(prev => (prev === panel ? null : panel));
        if (panel !== "settings") {
            setEditingDiagramId(null);
            setNewDiagram(null);
        }
    };

    // Diagram/risk panels are view-scoped — a route change drops the other mode's panel.
    useEffect(() => {
        setActiveRightPanel(prev =>
            view === "risks"
                ? (prev === "diagrams" || prev === "settings" ? null : prev)
                : (prev === "riskThresholds" || prev === "riskFilter" ? null : prev)
        );
    }, [view]);

    // Fix buttons hand the risk chat a structured, editable draft prompt.
    const handleRiskFix = (task: Task, item: RiskItem, reason: string) => {
        const assignees = (task.assignedMembers ?? []).join(", ") || "unassigned";
        const deadline = task.endDate ? formatDateForInput(task.endDate) : "none";
        setRiskDraftPrompt({
            nonce: Date.now(),
            text: [
                "Help me fix this flagged task — propose concrete updates as draft changes.",
                `Project: ${projectId} "${selectedProject?.title ?? ""}"`,
                `Task: ${task.id} "${task.title}"`,
                `Current state: status=${task.status}, priority=${task.priority ?? "none"}, deadline=${deadline}, assignees=${assignees}`,
                `Risk: ${item.severity} — ${item.title}: ${reason}`,
            ].join("\n"),
        });
        setActiveRightPanel("analyticChat");
    };

    // Step 6: validated draft changes go through the regular task update path —
    // the React Query cache write recalculates risks immediately.
    const updateTaskMutation = useUpdateTask(projectId, userId);
    const executeRiskDraft = async (draft: RiskTaskDraft) => {
        const payload: UpdateTaskPayload = {
            id: draft.taskId,
            // every applied fix is also an activity touch — clears "Low activity"
            // (stale_tasks reads updatedAt, falling back to createdAt)
            updatedAt: new Date(),
        };
        draft.changes.forEach(change => {
            switch (change.field) {
                case "status":
                    payload.status = change.to as TaskStatus;
                    break;
                case "priority":
                    payload.priority = change.to as TaskPriority;
                    break;
                case "deadline":
                    payload.endDate = change.to === "none" ? null : new Date(`${change.to}T00:00:00`);
                    break;
                case "assignee":
                    payload.assignedMembers = change.to === "unassigned" ? [] : [change.to];
                    break;
                case "check_in":
                    break; // updatedAt stamp above is the whole effect
            }
        });
        await updateTaskMutation.mutateAsync(payload);
    };

    // Subcategory Fix — one prompt covering every affected task/member.
    const handleRiskCategoryFix = (item: RiskItem) => {
        const taskLines = item.taskIds
            .map(id => tasks.find(t => t.id === id))
            .filter((t): t is Task => !!t)
            .map(t => `  - ${t.id} "${t.title}" (status=${t.status}, priority=${t.priority ?? "none"})`);
        const memberLines = item.memberIds.map(id => {
            const m = members.find(member => member.uid === id);
            return `  - ${id} "${m?.displayName || m?.email || id}"`;
        });
        setRiskDraftPrompt({
            nonce: Date.now(),
            text: [
                `Help me fix this risk subcategory — propose concrete updates as draft changes.`,
                `Project: ${projectId} "${selectedProject?.title ?? ""}"`,
                `Risk: ${item.severity} — ${item.title}`,
                `Description: ${item.description}`,
                `Affected: ${item.count} (${item.taskIds.length} tasks, ${item.memberIds.length} members)`,
                ...(taskLines.length > 0 ? ["Tasks:", ...taskLines] : []),
                ...(memberLines.length > 0 ? ["Members:", ...memberLines] : []),
            ].join("\n"),
        });
        setActiveRightPanel("analyticChat");
    };

    const editingDiagram = diagrams?.find(d => d.id === editingDiagramId) ?? null;
    const modalDiagram = editingDiagram ?? newDiagram;
    const isCreateMode = editingDiagram === null && newDiagram !== null;

    const openDiagramSettings = (id: string) => {
        setNewDiagram(null);
        setEditingDiagramId(id);
        setActiveRightPanel("settings");
    };

    const closeModal = () => {
        setEditingDiagramId(null);
        setNewDiagram(null);
        setActiveRightPanel(null);
    };

    const handleSaveDiagram = (updated: DiagramConfig) => {
        const persist = isCreateMode ? createProjectDiagram : updateProjectDiagram;
        const snapshot = diagrams;
        void persist(projectId, updated).catch(() => {
            toast.error(isCreateMode ? "Failed to add diagram" : "Failed to save diagram");
            setDiagrams(snapshot);
        });
        if (isCreateMode) {
            setDiagrams(prev => (prev ? [...prev, updated] : [updated]));
        } else {
            setDiagrams(prev => prev?.map(d => (d.id === updated.id ? updated : d)) ?? null);
        }
        closeModal();
    };

    const handleAddDiagram = () => {
        setEditingDiagramId(null);
        setNewDiagram({
            id: createDiagramId(),
            name: "New Diagram",
            chartType: "bar",
            metric: "status",
            filters: {
                ...DEFAULT_DIAGRAM_FILTERS,
                statuses: [...DEFAULT_DIAGRAM_FILTERS.statuses],
                priorities: [...DEFAULT_DIAGRAM_FILTERS.priorities],
                types: [...DEFAULT_DIAGRAM_FILTERS.types],
                categories: [...DEFAULT_DIAGRAM_FILTERS.categories],
                memberIds: [...DEFAULT_DIAGRAM_FILTERS.memberIds],
            },
            defaultVisible: true,
            createdAt: Date.now(),
        });
        setActiveRightPanel("settings");
    };

    const handleDeleteDiagram = (id: string) => {
        const diagramsSnapshot = diagrams;
        const prefsSnapshot = prefs;
        void deleteProjectDiagram(projectId, id).catch(() => {
            toast.error("Failed to delete diagram");
            setDiagrams(diagramsSnapshot);
            setPrefs(prefsSnapshot);
        });
        setDiagrams(prev => prev?.filter(d => d.id !== id) ?? null);
        setPrefs(prev => ({
            ...prev,
            order: prev.order.filter(oid => oid !== id),
            hiddenIds: prev.hiddenIds.filter(hid => hid !== id),
        }));
        closeModal();
    };

    const handleReorder = (order: string[]) => {
        setPrefs(prev => ({ ...prev, order }));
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

    // FAB stack — canonical spine bottom-to-top: board switch, Settings2,
    // mode toggle (accent), Gemini chat; "+" is scoped to the analytic view.
    const boardPath = `/projects/${projectId}/board`;
    const fabItems: AnalyticsFabItem[] = view === "risks" ? [
        {
            key: "chat",
            icon: <GeminiIcon size={32} />,
            format: "hollow",
            onClick: () => toggleRightPanel("analyticChat"),
            title: "Risk assistant",
        },
        {
            key: "mode",
            icon: <ChartColumnBig size={30} />,
            style: { "--local-color": "#3b82f6" },
            onClick: () => navigate(`/projects/${projectId}/analytic`),
            title: "Back to charts",
        },
        {
            key: "rules",
            icon: <Settings2 size={30} />,
            onClick: () => toggleRightPanel("riskThresholds"),
            title: "Risk rules and thresholds",
        },
        {
            key: "board",
            icon: <LayoutDashboard size={30} />,
            onClick: () => navigate(boardPath),
            title: "Back to board",
        },
        {
            key: "filters",
            icon: <Funnel size={30} />,
            active: activeRightPanel === "riskFilter",
            onClick: () => toggleRightPanel("riskFilter"),
            title: "Risk filters",
        },
    ] : [
        {
            key: "chat",
            icon: <GeminiIcon size={32} />,
            format: "hollow",
            onClick: () => toggleRightPanel("analyticChat"),
            title: "Analytics assistant",
        },
        {
            key: "mode",
            icon: <TriangleAlert size={30} />,
            style: { backgroundColor: "rgb(245, 158, 11)" },
            onClick: () => navigate(`/projects/${projectId}/risks`),
            title: "Risk analysis",
        },
        {
            key: "diagrams",
            icon: <Settings2 size={30} />,
            onClick: () => toggleRightPanel("diagrams"),
            title: "Diagrams panel",
        },
        {
            key: "board",
            icon: <LayoutDashboard size={30} />,
            onClick: () => navigate(boardPath),
            title: "Back to board",
        },
        {
            key: "add",
            icon: <Plus size={36} />,
            onClick: handleAddDiagram,
            title: "Add diagram",
        },
    ];

    const fabOffset = isAnalyticChatOpen ? "chat" : isPanelOpen ? "panel" : "none";

    return (
        <div className={styles.analyticsPage}>
            <div className={styles.container}>
                {view === "risks" ? (
                    <RisksAnalyticsView
                        report={riskReport}
                        projectId={projectId}
                        tasks={tasks}
                        members={members}
                        hiddenSeverities={riskFilters.hiddenSeverities}
                        showEmptyMetrics={riskFilters.showEmptyMetrics}
                        onFixTask={handleRiskFix}
                        onFixRisk={handleRiskCategoryFix}
                    />
                ) : (
                    <AnalyticsChartsView
                        diagrams={diagrams}
                        visibleDiagrams={visibleDiagrams}
                        tasks={tasks}
                        members={members}
                        onOpenSettings={openDiagramSettings}
                    />
                )}
            </div>
            {/* FAB offset tracks only this page's panels — Kanban chat/panel flags are scoped to the board. */}
            <AnalyticsFabStack items={fabItems} offset={fabOffset} />
            <AnalyticsRightDock
                activePanel={activeRightPanel}
                onClosePanel={() => setActiveRightPanel(null)}
                view={view}
                diagrams={diagrams}
                orderedDiagrams={orderedDiagrams}
                hiddenDiagramIds={prefs.hiddenIds}
                onReorderDiagrams={handleReorder}
                onToggleDiagramVisibility={handleToggleVisibility}
                modalDiagram={modalDiagram}
                isCreateMode={isCreateMode}
                tasks={tasks}
                members={members}
                onSaveDiagram={handleSaveDiagram}
                onDeleteDiagram={handleDeleteDiagram}
                onCloseModal={closeModal}
                riskThresholds={riskThresholds}
                onRiskRuleChange={handleRiskRuleChange}
                onRiskRulesReset={handleRiskRulesReset}
                riskFilters={riskFilters}
                onSeverityToggle={handleSeverityToggle}
                onShowEmptyMetricsChange={(value) => setRiskFilters(prev => ({ ...prev, showEmptyMetrics: value }))}
                onRiskFiltersReset={handleRiskFiltersReset}
                userId={userId}
                riskReport={riskReport}
                riskDraftPrompt={riskDraftPrompt}
                onRiskDraftConsumed={() => setRiskDraftPrompt(null)}
                onExecuteRiskDraft={executeRiskDraft}
                onExecuteAnalyticAction={executeAnalyticAction}
                hasSelectedProject={!!selectedProject}
            />
        </div>
    );
};

export default memo(ProjectAnalytics);
