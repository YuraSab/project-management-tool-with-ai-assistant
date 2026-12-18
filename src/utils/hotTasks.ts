import { useProjectControlStore } from "../store/projectControlStore";
import { useProfileStore } from "../store/profileStore";
import { formatDateForInput } from "./dateFormat";
import { clearHotTasksSnapshot, HotTasksFiltersSnapshot, loadHotTasksSnapshot, saveHotTasksSnapshot } from "./projectControls";


type HotTasksFilterState = Pick<
    ReturnType<typeof useProjectControlStore.getState>,
    "endDateFilter" | "sortValue" | "usersFilter" | "isInitialLoad" | "showUnassignedTasks"
>;

const pickHotTasksSnapshot = (store: ReturnType<typeof useProjectControlStore.getState>): HotTasksFiltersSnapshot => ({
    statusFilter: store.statusFilter,
    priorityFilter: store.priorityFilter,
    showNoPriorityTasks: store.showNoPriorityTasks,
    showDeclined: store.showDeclined,
    usersFilter: store.usersFilter,
    startDateFilter: store.startDateFilter,
    endDateFilter: store.endDateFilter,
    createdFromFilter: store.createdFromFilter,
    createdToFilter: store.createdToFilter,
    searchTermFilter: store.searchTermFilter,
    showUnassignedTasks: store.showUnassignedTasks,
    typesFilter: store.typesFilter,
    categoriesFilter: store.categoriesFilter,
    sortValue: store.sortValue,
    isInitialLoad: store.isInitialLoad,
    showAnalytics: store.showAnalytics,
});

export const isHotTasksFilterActive = (state: HotTasksFilterState = useProjectControlStore.getState()): boolean => {
    const uid = useProfileStore.getState().profile?.uid;
    const todayEnd = new Date().setHours(23, 59, 59, 999);

    return (
        state.sortValue === "Priority dec" &&
        formatDateForInput(state.endDateFilter) === formatDateForInput(todayEnd) &&
        state.usersFilter.length === 1 &&
        state.usersFilter[0].uid === uid &&
        !state.isInitialLoad &&
        !state.showUnassignedTasks
    );
};

export const applyHotTasksFilter = (): void => {
    const profile = useProfileStore.getState().profile;
    if (!profile) return;

    const store = useProjectControlStore.getState();
    const projectId = store.activeProjectId;

    // if active - restore prev filters
    if (isHotTasksFilterActive()) {
        const snapshot = projectId ? loadHotTasksSnapshot(projectId) : null;
        if (snapshot) {
            useProjectControlStore.setState(snapshot);
            if (projectId) clearHotTasksSnapshot(projectId);
        } else {
            store.clearFiltersAndSorts();
        }
        return;
    }

    // save current filter/sort state
    if (projectId) {
        saveHotTasksSnapshot(projectId, pickHotTasksSnapshot(store));
    }

    store.clearFiltersAndSorts();

    const todayEnd = new Date().setHours(23, 59, 59, 999);

    useProjectControlStore.setState({
        statusFilter: ["todo", "in_progress"],
        endDateFilter: formatDateForInput(todayEnd),
        sortValue: "Priority dec",
        showUnassignedTasks: false,
        isInitialLoad: false,
        usersFilter: [profile],
    });
};
