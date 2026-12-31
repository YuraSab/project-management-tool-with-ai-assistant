import { AnalyticsView, DiagramConfig } from "../../types/projectAnalytics";
import { RiskCategory, RiskFilterPrefs, RiskReport, RiskRuleConfig, RiskSeverity, RiskThresholds } from "../../types/risk";
import { RiskDraftPrompt, RiskTaskDraft } from "../../types/riskChat";
import { AnalyticActionExecutionContext, AnalyticChatAction } from "../../types/analyticChat";
import { Task } from "../../types/task";
import { UserProfile } from "../../types/user";
import AnalyticChat, { AnalyticChatRiskMode } from "../aiChat/AnalyticChat";
import DiagramSettingsPanel from "./DiagramSettingsPanel";
import DiagramsPanel from "./DiagramsPanel";
import RiskFilterPanel from "./RiskFilterPanel";
import RiskThresholdsPanel from "./RiskThresholdsPanel";
import styles from "./ProjectAnalytics.module.css";

// Single right-side surface at a time — mirrors switchRightPanelView exclusivity on the board.
export type AnalyticsRightPanel = "diagrams" | "analyticChat" | "settings" | "riskThresholds" | "riskFilter";

interface AnalyticsRightDockProps {
    activePanel: AnalyticsRightPanel | null;
    onClosePanel: () => void;
    view: AnalyticsView;
    // diagrams panel (layout order/visibility)
    diagrams: DiagramConfig[] | null;
    orderedDiagrams: DiagramConfig[];
    hiddenDiagramIds: string[];
    onReorderDiagrams: (order: string[]) => void;
    onToggleDiagramVisibility: (id: string) => void;
    // diagram settings modal (edit + create share this surface)
    modalDiagram: DiagramConfig | null;
    isCreateMode: boolean;
    tasks: Task[];
    members: UserProfile[];
    onSaveDiagram: (diagram: DiagramConfig) => void;
    onDeleteDiagram: (id: string) => void;
    onCloseModal: () => void;
    // risk rules panel
    riskThresholds: RiskThresholds;
    onRiskRuleChange: (category: RiskCategory, patch: Partial<RiskRuleConfig>) => void;
    onRiskRulesReset: () => void;
    // risk filter panel
    riskFilters: RiskFilterPrefs;
    onSeverityToggle: (severity: RiskSeverity) => void;
    onShowEmptyMetricsChange: (value: boolean) => void;
    onRiskFiltersReset: () => void;
    // unified Gemini chat — risk prop switches it to the risk assistant
    userId: string;
    riskReport: RiskReport;
    riskDraftPrompt: RiskDraftPrompt | null;
    onRiskDraftConsumed: () => void;
    onExecuteRiskDraft: (draft: RiskTaskDraft) => Promise<void>;
    onExecuteAnalyticAction: (action: AnalyticChatAction, ctx: AnalyticActionExecutionContext) => Promise<string | void>;
    hasSelectedProject: boolean;
}

// Owns every right-side surface: diagram settings modal, diagrams/rules/filter
// panels, and the unified chat dock. Only one can be open at a time.
const AnalyticsRightDock = ({
    activePanel,
    onClosePanel,
    view,
    diagrams,
    orderedDiagrams,
    hiddenDiagramIds,
    onReorderDiagrams,
    onToggleDiagramVisibility,
    modalDiagram,
    isCreateMode,
    tasks,
    members,
    onSaveDiagram,
    onDeleteDiagram,
    onCloseModal,
    riskThresholds,
    onRiskRuleChange,
    onRiskRulesReset,
    riskFilters,
    onSeverityToggle,
    onShowEmptyMetricsChange,
    onRiskFiltersReset,
    userId,
    riskReport,
    riskDraftPrompt,
    onRiskDraftConsumed,
    onExecuteRiskDraft,
    onExecuteAnalyticAction,
    hasSelectedProject,
}: AnalyticsRightDockProps) => {
    const isPanelOpen = activePanel === "diagrams";
    const isAnalyticChatOpen = activePanel === "analyticChat";
    const isSettingsOpen = activePanel === "settings";
    const isRiskPanelOpen = activePanel === "riskThresholds";
    const isRiskFilterOpen = activePanel === "riskFilter";

    const riskChat: AnalyticChatRiskMode | undefined = view === "risks"
        ? {
            report: riskReport,
            tasks,
            members,
            draftPrompt: riskDraftPrompt,
            onDraftConsumed: onRiskDraftConsumed,
            onExecuteDraft: onExecuteRiskDraft,
        }
        : undefined;

    return (
        <>
            {modalDiagram && isSettingsOpen && (
                <DiagramSettingsPanel
                    key={`${isCreateMode ? "create" : "edit"}:${modalDiagram.id}`}
                    diagram={modalDiagram}
                    mode={isCreateMode ? "create" : "edit"}
                    tasks={tasks}
                    members={members}
                    onSave={onSaveDiagram}
                    onDelete={() => onDeleteDiagram(modalDiagram.id)}
                    onClose={onCloseModal}
                />
            )}
            {isPanelOpen && (
                <DiagramsPanel
                    diagrams={orderedDiagrams}
                    hiddenIds={hiddenDiagramIds}
                    onReorder={onReorderDiagrams}
                    onToggleVisibility={onToggleDiagramVisibility}
                    onClose={onClosePanel}
                />
            )}
            {isRiskPanelOpen && (
                <RiskThresholdsPanel
                    thresholds={riskThresholds}
                    onChange={onRiskRuleChange}
                    onReset={onRiskRulesReset}
                    onClose={onClosePanel}
                />
            )}
            {isRiskFilterOpen && (
                <RiskFilterPanel
                    filters={riskFilters}
                    onSeverityToggle={onSeverityToggle}
                    onShowEmptyMetricsChange={onShowEmptyMetricsChange}
                    onReset={onRiskFiltersReset}
                    onClose={onClosePanel}
                />
            )}
            {isAnalyticChatOpen && (
                <div className={styles.chatBackdrop} onClick={onClosePanel}/>
            )}
            {isAnalyticChatOpen && hasSelectedProject && (
                <div className={styles.chatDock}>
                    <AnalyticChat
                        diagrams={diagrams ?? []}
                        members={members}
                        userId={userId}
                        onClose={onClosePanel}
                        hiddenDiagramIds={hiddenDiagramIds}
                        onExecuteAction={onExecuteAnalyticAction}
                        isOpen={isAnalyticChatOpen}
                        risk={riskChat}
                    />
                </div>
            )}
        </>
    );
};

export default AnalyticsRightDock;
