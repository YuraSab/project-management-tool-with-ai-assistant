import { create } from "zustand";
import { SortOption,  Task,  TASK_CATEGORIES,  TASK_PRIORITIES,  TASK_ACTIVE_STATUSES,  TASK_TYPES,  TaskCategory,  TaskPriority,  TaskStatus,  TaskType } from "../types/task";
import { Project } from "../types/project";
import { UserProfile } from "../types/user.ts";
import { INITIAL_PROJECT_CONTROLS, loadProjectControls as readProjectControls, saveProjectControls, ProjectControlsData } from "../utils/projectControls";
import { useAIChatStore } from "./aiChatStore";

const toggleItem = <T>(array: T[], value: T): T[] =>
    array.includes(value) ? array.filter((el) => el !== value) : [...array, value];

const toggleUser = (users: UserProfile[], user: UserProfile): UserProfile[] =>
    users.some((u) => u.uid === user.uid)
        ? users.filter((el) => el.uid !== user.uid)
        : [...users, user];

export interface ProjectControlState {
    // ---- PROJECT ----
    selectedProject: Project | null;
    setSelectedProject: (project: Project | null) => void;
    // ---- TASK ----
    selectedTask: Task | null;
    setSelectedTask: (task: Task | null) => void;
    // ---- PANELS ----
    isRightPanelActive: boolean;
    setIsRightPanelActive: (value: boolean) => void;
    isLeftPanelActive: boolean;
    setIsLeftPanelActive: (value: boolean) => void;
    isEditTaskActive: boolean;
    setIsEditTaskActive: (value: boolean) => void;
    isAddTaskActive: boolean;
    setIsAddTaskActive: (value: boolean) => void;
    isProjectSettingsActive: boolean;
    setIsProjectSettingsActive: () => void;
    closePanels: () => void;
    showDeclined: boolean;
    setShowDeclined: (value: boolean) => void;
    showAnalytics: boolean;
    setShowAnalytics: (value: boolean) => void;
    // ---- FILTERS ----
    statusFilter: TaskStatus[];
    setStatusFilter: (value: TaskStatus) => void;
    priorityFilter: TaskPriority[];
    setPriorityFilter: (value: TaskPriority) => void;
    showNoPriorityTasks: boolean;
    setShowNoPriorityTasks: (value: boolean) => void;
    usersFilter: UserProfile[];
    setUserFilter: (value: UserProfile) => void;
    setUsersFilter: (values: UserProfile[]) => void;
    startDateFilter: string;
    setStartDateFilter: (value: string) => void;
    endDateFilter: string;
    setEndDateFilter: (value: string) => void;
    createdFromFilter: string;
    setCreatedFromFilter: (value: string) => void;
    createdToFilter: string;
    setCreatedToFilter: (value: string) => void;
    searchTermFilter: string;
    setSearchTermFilter: (value: string) => void;
    showUnassignedTasks: boolean;
    setShowUnassignedTasks: (value: boolean) => void;
    typesFilter: TaskType[];
    setTypesFilter: (value: TaskType) => void;
    categoriesFilter: TaskCategory[];
    setCategoriesFilter: (value: TaskCategory) => void;
    // ---- SORT ----
    sortValue: SortOption;
    setSortValue: (value: SortOption) => void;
    // ---- FILTERS AND SORTS ----
    clearFiltersAndSorts: () => void;
    // ---- UTILITY ----
    isInitialLoad: boolean;
    setIsInitialLoad: (value: boolean) => void;
    showTaskCounter: boolean;
    setShowTaskCounter: (value: boolean) => void;
    showAIChat: boolean;
    setShowAIChat: (value: boolean) => void;
    showHotTasks: boolean;
    setShowHotTasks: (value: boolean) => void;
    removeBlockRelationsOnDone: boolean;
    setRemoveBlockRelationsOnDone: (value: boolean) => void;
    // ---- BLOCKER PICKING (ephemeral, never persisted) ----
    isPickingBlockers: boolean;
    setIsPickingBlockers: (value: boolean) => void;
    // Mirror of TaskEdit's blockedBy while picking; the board reads it for highlights.
    pickedBlockerIds: string[];
    setPickedBlockerIds: (ids: string[]) => void;
    // Last blocker the user asked to locate on the board ({taskId, nonce} retriggers pulses).
    blockerFocus: { taskId: string, nonce: number } | null;
    setBlockerFocus: (focus: { taskId: string, nonce: number } | null) => void;
    // ---- PERSISTENCE ----
    activeProjectId: string | null;
    loadProjectControls: (projectId: string) => void;
}

export const useProjectControlStore = create<ProjectControlState>((set) => ({
    // ---- PROJECT ----
    selectedProject: null,
    setSelectedProject: (project) => set({ selectedProject: project }),
    // ---- TASK ----
    selectedTask: null,
    setSelectedTask: (task) => set({ selectedTask: task }),
    // ---- PANELS ----
    isRightPanelActive: false,
    setIsRightPanelActive: (value) => set({ isRightPanelActive: value }),
    isLeftPanelActive: false,
    setIsLeftPanelActive: (value) => set({ isLeftPanelActive: value }),
    isEditTaskActive: false,
    setIsEditTaskActive: (value) => set({ isEditTaskActive: value }),
    isAddTaskActive: false,
    setIsAddTaskActive: (value) => set({ isAddTaskActive: value }),
    isProjectSettingsActive: false,
    setIsProjectSettingsActive: () => set((state) => ({ isProjectSettingsActive: !state.isProjectSettingsActive })),
    closePanels: () => {
        // Chat-open lives in a separate store; reset it too so tab switches
        // (e.g. board -> analytics) can't leave a phantom open-panel flag.
        useAIChatStore.getState().setIsAIChatOpened(false);
        set({
            selectedTask: null,
            isLeftPanelActive: false,
            isRightPanelActive: false,
            isAddTaskActive: false,
            isEditTaskActive: false,
            isPickingBlockers: false,
            pickedBlockerIds: [],
            blockerFocus: null,
        });
    },
    showDeclined: false,
    setShowDeclined: (value) => set({ showDeclined: value }),
    showAnalytics: false,
    setShowAnalytics: (value) => set({ showAnalytics: value }),
    // ---- FILTERS ----
    statusFilter: [...TASK_ACTIVE_STATUSES],
    setStatusFilter: (value) => set((state) => ({ statusFilter: toggleItem(state.statusFilter, value) })),
    priorityFilter: [...TASK_PRIORITIES],
    setPriorityFilter: (value) => set((state) => ({ priorityFilter: toggleItem(state.priorityFilter, value) })),
    showNoPriorityTasks: true,
    setShowNoPriorityTasks: (value) => set({ showNoPriorityTasks: value }),
    usersFilter: [],
    setUserFilter: (user) => set((state) => ({ usersFilter: toggleUser(state.usersFilter, user) })),
    setUsersFilter: (users) => set({ usersFilter: users }),
    startDateFilter: "",
    setStartDateFilter: (value) => set({ startDateFilter: value }),
    endDateFilter: "",
    setEndDateFilter: (value) => set({ endDateFilter: value }),
    createdFromFilter: "",
    setCreatedFromFilter: (value) => set({ createdFromFilter: value }),
    createdToFilter: "",
    setCreatedToFilter: (value) => set({ createdToFilter: value }),
    searchTermFilter: '',
    setSearchTermFilter: (value) => set({ searchTermFilter: value }),
    showUnassignedTasks: true,
    setShowUnassignedTasks: (value) => set({ showUnassignedTasks: value }),
    typesFilter: TASK_TYPES,
    setTypesFilter: (value) => set((state) => ({ typesFilter: toggleItem(state.typesFilter, value) })),
    categoriesFilter: TASK_CATEGORIES,
    setCategoriesFilter: (value) => set((state) => ({ categoriesFilter: toggleItem(state.categoriesFilter, value) })),
    // ---- SORT ----
    sortValue: "none",
    setSortValue: (value) => set({ sortValue: value }),
    // ---- FILTERS AND SORTS ----
    clearFiltersAndSorts: () => set({
        statusFilter: [...INITIAL_PROJECT_CONTROLS.statusFilter],
        priorityFilter: [...INITIAL_PROJECT_CONTROLS.priorityFilter],
        showNoPriorityTasks: INITIAL_PROJECT_CONTROLS.showNoPriorityTasks,
        usersFilter: [...INITIAL_PROJECT_CONTROLS.usersFilter],
        startDateFilter: INITIAL_PROJECT_CONTROLS.startDateFilter,
        endDateFilter: INITIAL_PROJECT_CONTROLS.endDateFilter,
        createdFromFilter: INITIAL_PROJECT_CONTROLS.createdFromFilter,
        createdToFilter: INITIAL_PROJECT_CONTROLS.createdToFilter,
        sortValue: INITIAL_PROJECT_CONTROLS.sortValue,
        searchTermFilter: INITIAL_PROJECT_CONTROLS.searchTermFilter,
        showUnassignedTasks: INITIAL_PROJECT_CONTROLS.showUnassignedTasks,
        typesFilter: [...INITIAL_PROJECT_CONTROLS.typesFilter],
        categoriesFilter: [...INITIAL_PROJECT_CONTROLS.categoriesFilter],
        showTaskCounter: INITIAL_PROJECT_CONTROLS.showTaskCounter,
        showAIChat: INITIAL_PROJECT_CONTROLS.showAIChat,
        showHotTasks: INITIAL_PROJECT_CONTROLS.showHotTasks,
        removeBlockRelationsOnDone: INITIAL_PROJECT_CONTROLS.removeBlockRelationsOnDone,
        isInitialLoad: INITIAL_PROJECT_CONTROLS.isInitialLoad,
    }),
    // ---- UTILITY ----
    isInitialLoad: true,
    setIsInitialLoad: (value) => set({ isInitialLoad: value }),
    showTaskCounter: true,
    setShowTaskCounter: (value) => set({ showTaskCounter: value }),
    showAIChat: true,
    setShowAIChat: (value) => set({ showAIChat: value }),
    showHotTasks: true,
    setShowHotTasks: (value) => set({ showHotTasks: value }),
    removeBlockRelationsOnDone: false,
    setRemoveBlockRelationsOnDone: (value) => set({ removeBlockRelationsOnDone: value }),
    // ---- BLOCKER PICKING ----
    isPickingBlockers: false,
    setIsPickingBlockers: (value) => set({ isPickingBlockers: value }),
    pickedBlockerIds: [],
    setPickedBlockerIds: (ids) => set({ pickedBlockerIds: ids }),
    blockerFocus: null,
    setBlockerFocus: (focus) => set({ blockerFocus: focus }),
    // ---- PERSISTENCE ----
    activeProjectId: null,
    loadProjectControls: (projectId) => {
        const controls = readProjectControls(projectId);
        set({ ...controls, activeProjectId: projectId });
    },
}));

const pickProjectControls = (state: ProjectControlState): ProjectControlsData => ({
    statusFilter: state.statusFilter,
    priorityFilter: state.priorityFilter,
    showNoPriorityTasks: state.showNoPriorityTasks,
    usersFilter: state.usersFilter,
    startDateFilter: state.startDateFilter,
    endDateFilter: state.endDateFilter,
    createdFromFilter: state.createdFromFilter,
    createdToFilter: state.createdToFilter,
    searchTermFilter: state.searchTermFilter,
    showUnassignedTasks: state.showUnassignedTasks,
    typesFilter: state.typesFilter,
    categoriesFilter: state.categoriesFilter,
    sortValue: state.sortValue,
    showTaskCounter: state.showTaskCounter,
    showAIChat: state.showAIChat,
    showHotTasks: state.showHotTasks,
    isInitialLoad: state.isInitialLoad,
    showDeclined: state.showDeclined,
    showAnalytics: state.showAnalytics,
    removeBlockRelationsOnDone: state.removeBlockRelationsOnDone,
});

const PERSISTED_CONTROL_KEYS = Object.keys(INITIAL_PROJECT_CONTROLS) as (keyof ProjectControlsData)[];

useProjectControlStore.subscribe((state, prevState) => {
    const projectId = state.activeProjectId;
    if (!projectId || prevState.activeProjectId !== projectId) return;
    const hasChanges = PERSISTED_CONTROL_KEYS.some((key) => state[key] !== prevState[key]);
    if (hasChanges) {
        saveProjectControls(projectId, pickProjectControls(state));
    }
});