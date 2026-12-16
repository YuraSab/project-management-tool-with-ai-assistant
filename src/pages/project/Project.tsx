import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { useShallow } from "zustand/react/shallow";
import { AlignJustify, ChartColumn, Flame, Kanban, LayoutDashboard, ListX, Plus, Settings } from "lucide-react";
import { switchRightPanelView } from "../../utils/panelManager";
import { applyHotTasksFilter, isHotTasksFilterActive } from "../../utils/hotTasks";
import { useProject } from "../../hooks/project/useProject";
import { useAuthStore } from "../../store/authStore";
import { useProfileStore } from "../../store/profileStore";
import { useProjectControlStore } from "../../store/projectControlStore";
import { useAIChatStore } from "../../store/aiChatStore";
import { FAB, GeminiIcon, Hint } from '../../ui';
import { toast } from "../../utils/toaster.ts";
import { useTask } from "../../hooks/task/useTask.ts";
import { useTasks } from "../../hooks/task/useTasks.ts";
import { useUrlQueryParam } from "../../hooks/route/useUrlQueryParam.ts";
import { isSinglePanelViewport } from "../../utils/isSinglePanelViewport.ts";
import LeftPanelProject from "../../components/leftPanel/projectSidebar/ProjectSidebar";
import RightPanelProject from "../../components/rightPanel/rightPanelProject/RightPanelProject";
import KanbanBoard from "../../components/kanban/kanbanBoard/KanbanBoard.tsx";
import ProjectAnalytics from "../../components/projectAnalytics/ProjectAnalytics";
import Error from "../../components/error/Error";
import Loader from "../../components/loader/Loader.tsx";
import styles from './Project.module.css';

const Project = () => {
    const { projectId } = useParams();
    const { value: taskIdFromUrl, deleteQueryParam: deleteTaskIdFromUrl } = useUrlQueryParam("taskId");

    const user = useAuthStore((state) => state.user);
    const theme = useProfileStore((state) => state.profile?.theme);
    const isAIChatOpened  = useAIChatStore((state) => state.isAIChatOpened);
    const {
        setSelectedProject, 
        setSelectedTask,
        isRightPanelActive, setIsRightPanelActive,
        isLeftPanelActive, setIsLeftPanelActive,
        isAddTaskActive,
        setIsEditTaskActive,
        closePanels,
        showAIChat,
        showHotTasks,
        showDeclined, setShowDeclined,
        showAnalytics, setShowAnalytics,
        loadProjectControls
    } = useProjectControlStore(useShallow((state) => ({
        setSelectedProject: state.setSelectedProject, 
        setSelectedTask: state.setSelectedTask,
        isRightPanelActive: state.isRightPanelActive, setIsRightPanelActive: state.setIsRightPanelActive,
        isLeftPanelActive: state.isLeftPanelActive, setIsLeftPanelActive: state.setIsLeftPanelActive,
        isAddTaskActive: state.isAddTaskActive,
        setIsEditTaskActive: state.setIsEditTaskActive,
        closePanels: state.closePanels,
        showAIChat: state.showAIChat,
        showHotTasks: state.showHotTasks,
        showDeclined: state.showDeclined, setShowDeclined: state.setShowDeclined,
        showAnalytics: state.showAnalytics, setShowAnalytics: state.setShowAnalytics,
        loadProjectControls: state.loadProjectControls
    })));

    const hotTasksFilterState = useProjectControlStore(useShallow((state) => ({
        endDateFilter: state.endDateFilter,
        sortValue: state.sortValue,
        usersFilter: state.usersFilter,
        isInitialLoad: state.isInitialLoad,
        showUnassignedTasks: state.showUnassignedTasks
    })));
    const isHotTasksActive = isHotTasksFilterActive(hotTasksFilterState);

    const { data: currentProject, isPending: isLoadingProject, isError } = useProject(projectId || "");
    const { data: projectTasks } = useTasks(projectId || '', user?.uid || '');
    const [dismissedHintProjectId, setDismissedHintProjectId] = useState<string | null>(null);
    
    const canAccess = useMemo(() => {
        if (!user || !currentProject) return false;
        return currentProject.assignedMembers.includes(user.uid);
    }, [user, currentProject]);

    const shouldLoadTaskByUrl = !!taskIdFromUrl && !isLoadingProject && canAccess;
    const { data: taskByUrl, isFetched: isFetchedTaskByUrl, isError: isTaskByUrlError } = useTask(taskIdFromUrl ?? "", { enabled: shouldLoadTaskByUrl });

    const hanldeBurgerMenuClick = () => {
        if (isSinglePanelViewport()) switchRightPanelView("closeAll");
        setIsLeftPanelActive(true);
    }

    const hasNoTasks = Array.isArray(projectTasks) && projectTasks.length === 0;
    const showEmptyProjectHint = hasNoTasks && dismissedHintProjectId !== projectId;

    const handleHintClick = () => {
        setDismissedHintProjectId(projectId ?? null);
        switchRightPanelView('aiChat');
    };

    const handleAnalyticsClick = () => {
        setShowAnalytics(!showAnalytics);
        closePanels();
    }
    
    useEffect(() => {
        setSelectedProject(currentProject || null);
    }, [currentProject, setSelectedProject]);

    // ======== HYDRATE SAVED FILTERS & SETTINGS FOR THIS PROJECT ========
    useEffect(() => {
        if (projectId) loadProjectControls(projectId);
    }, [projectId, loadProjectControls]);
    
    // ======== LOAD TASK FROM URL QUERY PARAMS ========
    useEffect(() => {   
        if (!taskIdFromUrl || isLoadingProject) return;
        if (!canAccess) {
            toast.error("You don't have access to this project");
            deleteTaskIdFromUrl();
            return;
        }
        if (!isFetchedTaskByUrl) return;
        if (isTaskByUrlError) {
            toast.error("Failed to load task");
            deleteTaskIdFromUrl();
            return;
        };

        if (!taskByUrl) {
            toast.warning("Task not found");
        } else {
            setIsRightPanelActive(true);
            setIsEditTaskActive(true);
            setSelectedTask(taskByUrl);
        }
        deleteTaskIdFromUrl();
    }, [taskIdFromUrl, deleteTaskIdFromUrl, taskByUrl, isFetchedTaskByUrl, isTaskByUrlError, isLoadingProject, canAccess, setIsRightPanelActive, setIsEditTaskActive, setSelectedTask]);

    if (isLoadingProject) return <Loader label={"Loading project..."} variant="section"/>;
    if (isError || !canAccess) return <Error type={isError ? 'server_crash' : 'no_access'}/>;

    return (
        <div className={styles.main}>
            {(isLeftPanelActive || isRightPanelActive) && (
                <div className={styles.backdrop} onClick={closePanels}></div>
            )}
            {!showAnalytics && (isLeftPanelActive
                ? <LeftPanelProject/>
                : <div onClick={hanldeBurgerMenuClick} className={styles.burgerMenu}>
                      <AlignJustify size={28}/>
                  </div>
            )}
            {showAnalytics
                ? <ProjectAnalytics projectId={projectId || ''} userId={user?.uid ?? ''} tasks={projectTasks ?? []} memberIds={currentProject?.assignedMembers ?? []} onBack={() => setShowAnalytics(false)}/>
                : <KanbanBoard projectId={projectId || ''}/>
            }
            {showEmptyProjectHint && (
                <Hint
                    className={styles.emptyProjectHint}
                    text="Generate tasks with AI"
                    onClick={handleHintClick}
                    onClose={() => setDismissedHintProjectId(projectId ?? null)}
                />
            )}
            {isRightPanelActive && <RightPanelProject/>}
            {!showAnalytics && (
            <div className={`${styles.fabGroup} ${isRightPanelActive ? styles.panelOpen : ''} ${isAIChatOpened ? styles.aiChatOpen : ''}`}>
                <FAB
                    style={{ position: "static" }}
                    onClick={handleAnalyticsClick}
                    title={showAnalytics ? "Back to board" : "Project charts"}
                    aria-label={showAnalytics ? "Back to board" : "Project charts"}
                >
                    {showAnalytics
                        ? <LayoutDashboard size={30} color={theme}/>
                        : <ChartColumn size={30} color={theme}/>
                    }
                </FAB>
                <FAB style={{ position: "static" }} onClick={() => setIsLeftPanelActive(true)} className={styles.projectSettingsIcon}>
                    <Settings size={32} color={theme}/>
                </FAB>
                <FAB 
                    style={{ position: "static", backgroundColor: showDeclined ? "#10b981" : "#64748B" }} 
                    onClick={() => setShowDeclined(!showDeclined)}
                    title={showDeclined ? "Back to board" : "Declined tasks"} aria-label={showDeclined ? "Main tasks" : "Declined tasks"}
                >
                    {showDeclined
                        ? <Kanban size={30} color={theme}/> // icon for switching to active
                        : <ListX size={30} color={theme}/> // icon for switching to declined
                    }
                </FAB>
                {showHotTasks && (
                    <FAB
                        style={{ position: "static" }}
                        onClick={applyHotTasksFilter}
                        className={`${styles.hotTasksButton} ${isHotTasksActive ? styles.hotTasksActive : ''}`}
                    >
                        <Flame size={30}/>
                    </FAB>
                )}
                {showAIChat && (
                    <FAB style={{ position: "static" }} onClick={() => switchRightPanelView(isAIChatOpened ? 'closeAll' : 'aiChat')} format={'hollow'}>
                        <GeminiIcon size={32}/>
                    </FAB>
                )}
                <FAB style={{ position: "static" }} onClick={() => switchRightPanelView(isAddTaskActive ? 'closeAll' : 'addTask')}>
                    <Plus size={36} color={theme}/>
                </FAB>
            </div>
            )}
        </div>
    );
};

export default Project;