import React, {useCallback, useEffect, useMemo, useState} from "react"
import { useParams } from "react-router-dom"
import { useShallow } from "zustand/react/shallow";
import { UserProfile } from "../../../types/user";
import { SORT_OPTIONS, TASK_CATEGORIES, TASK_PRIORITIES, TASK_ACTIVE_STATUSES, TASK_TYPES, TaskCategory, TaskPriority, TaskStatus, TaskType } from "../../../types/task"
import { toast } from "../../../utils/toaster";
import { useProject } from "../../../hooks/project/useProject"
import { useProjectUsers } from "../../../hooks/project/useProjectUsers"
import { useProjectControlStore } from "../../../store/projectControlStore"
import { Title, TextInput, DateInput, CustomSelect, CustomMultiSelector, StatusCheckBox, NoStatusCheckBox, CustomButton, MemberSelector, SelectorBlock } from '../../../ui';
import AssignMembersFilter from "../../asignMembers/AssignMembersFilter";
import styles from "./ProjectFilters.module.css";

const ProjectFilters: React.FC = () => {
    const { projectId } = useParams();
    const { data: project } = useProject(projectId || '');
    const { data: projectMembers} = useProjectUsers(project?.assignedMembers || []);

    const {
        statusFilter, setStatusFilter,
        startDateFilter, setStartDateFilter,
        endDateFilter, setEndDateFilter,
        createdFromFilter, setCreatedFromFilter,
        createdToFilter, setCreatedToFilter,
        priorityFilter, setPriorityFilter,
        sortValue, setSortValue,
        setUserFilter, setUsersFilter,
        searchTermFilter, setSearchTermFilter,
        setIsInitialLoad, isInitialLoad,
        usersFilter,
        showUnassignedTasks, setShowUnassignedTasks,
        showNoPriorityTasks, setShowNoPriorityTasks,
        showTaskCounter, setShowTaskCounter,
        typesFilter, setTypesFilter,
        categoriesFilter, setCategoriesFilter,
        clearFiltersAndSorts,
        showAIChat, setShowAIChat,
        showHotTasks, setShowHotTasks,
        removeBlockRelationsOnDone, setRemoveBlockRelationsOnDone,
        showDeclined
    } = useProjectControlStore(useShallow((state) => ({
        statusFilter: state.statusFilter, setStatusFilter: state.setStatusFilter,
        startDateFilter: state.startDateFilter, setStartDateFilter: state.setStartDateFilter,
        endDateFilter: state.endDateFilter, setEndDateFilter: state.setEndDateFilter,
        createdFromFilter: state.createdFromFilter, setCreatedFromFilter: state.setCreatedFromFilter,
        createdToFilter: state.createdToFilter, setCreatedToFilter: state.setCreatedToFilter,
        priorityFilter: state.priorityFilter, setPriorityFilter: state.setPriorityFilter,
        sortValue: state.sortValue, setSortValue: state.setSortValue,
        setUserFilter: state.setUserFilter, setUsersFilter: state.setUsersFilter,
        searchTermFilter: state.searchTermFilter, setSearchTermFilter: state.setSearchTermFilter,
        setIsInitialLoad: state.setIsInitialLoad, isInitialLoad: state.isInitialLoad,
        usersFilter: state.usersFilter,
        showUnassignedTasks: state.showUnassignedTasks, setShowUnassignedTasks: state.setShowUnassignedTasks,
        showNoPriorityTasks: state.showNoPriorityTasks, setShowNoPriorityTasks: state.setShowNoPriorityTasks,
        showTaskCounter: state.showTaskCounter, setShowTaskCounter: state.setShowTaskCounter,
        typesFilter: state.typesFilter, setTypesFilter: state.setTypesFilter,
        categoriesFilter: state.categoriesFilter, setCategoriesFilter: state.setCategoriesFilter,
        clearFiltersAndSorts: state.clearFiltersAndSorts,
        showAIChat: state.showAIChat, setShowAIChat: state.setShowAIChat,
        showHotTasks: state.showHotTasks, setShowHotTasks: state.setShowHotTasks,
        removeBlockRelationsOnDone: state.removeBlockRelationsOnDone, setRemoveBlockRelationsOnDone: state.setRemoveBlockRelationsOnDone,
        showDeclined: state.showDeclined,
    })));
    const [addMembersActive, setAddMembersActive] = useState<boolean>(false);
    const [localAssignedMembersIds, setLocalAssignedMembersIds] = useState<string[]>([]);
    const [taskTypesActive, setTaskTypesActive] = useState<boolean>(false);
    const [taskCategoriesActive, setTaskCategoriesActive] = useState<boolean>(false);

    useEffect(() => {
        if (isInitialLoad && projectMembers && projectMembers.length > 0) {
            setUsersFilter(projectMembers);
            setIsInitialLoad(false);
        }
    }, [projectMembers, isInitialLoad, setUsersFilter, setIsInitialLoad]);

    useEffect(() => {
        setLocalAssignedMembersIds(usersFilter.map((member) => member.uid));
    }, [usersFilter]);

    const handleMemberClick = useCallback((member: UserProfile) => {
        setUserFilter(member);
        setLocalAssignedMembersIds((prev) => prev.includes(member.uid)
            ? prev.filter((mId) => mId !== member.uid)
            : [...prev, member.uid]
        );
    }, [setUserFilter, setLocalAssignedMembersIds]);

    const handleClearFilters = useCallback(() => {
        if (!projectMembers) return ;
        clearFiltersAndSorts();
        setLocalAssignedMembersIds(projectMembers.map(m => m.uid));
        setUsersFilter(projectMembers);
        toast.info('Filters cleared')
    }, [clearFiltersAndSorts, setUsersFilter, projectMembers]);

    const projectMembersMap = useMemo<Map<string, UserProfile>>(() => (
        new Map(projectMembers
            ? projectMembers.map(m => [m.uid, m])
            : []
        )
    ), [projectMembers]);

    return (
        <div className={styles.filterSortPanel}>
            {!showDeclined && (
                <Title text={'Status'}/>
            )}
            {!showDeclined && (
                <div className={styles.checkboxBlock}>
                    {TASK_ACTIVE_STATUSES.map((status) => (
                        <StatusCheckBox<TaskStatus>
                            status={status}
                            checked={statusFilter.includes(status)}
                            setStatusFilter={setStatusFilter}
                            key={status}
                        />
                    ))}
                </div>
            )}
            <Title text={'Priority'}/>
            <div className={styles.checkboxBlock}>
                {TASK_PRIORITIES.map((priority) => (
                    <StatusCheckBox<TaskPriority>
                        status={priority}
                        checked={priorityFilter.includes(priority)}
                        setStatusFilter={setPriorityFilter}
                        key={priority}
                    />
                ))}
            </div>
            <NoStatusCheckBox text={'No priority'} checked={showNoPriorityTasks} onChange={setShowNoPriorityTasks} style={{ paddingTop: 2 }}/>
            <Title text={'Assigned members'}/>
            <AssignMembersFilter
                projectAssignedMembers={projectMembers || []}
                localAssignedMembersIds={localAssignedMembersIds}
                onSelectMembersActive={() => setAddMembersActive(!addMembersActive)}
                uniqueText={"Select members"} maxIcons={2} iconSize={28}
            />
            {addMembersActive && (
                <MemberSelector membersMap={projectMembersMap} selectedMembersIds={localAssignedMembersIds || []} clickAction={handleMemberClick}/>
            )}
            <NoStatusCheckBox text={'Unassigned'} checked={showUnassignedTasks} onChange={setShowUnassignedTasks}/>
            <Title text={'Types'}/>
            <SelectorBlock children={'Types'} onSelectorActive={() => setTaskTypesActive((prev) => !prev)}/>
            {taskTypesActive && (
                <CustomMultiSelector options={TASK_TYPES} selectedOptions={typesFilter} onChange={(value) => setTypesFilter(value as TaskType)}/>
            )}
            <Title text={'Categories'}/>
            <SelectorBlock children={'Categories'} onSelectorActive={() => setTaskCategoriesActive((prev) => !prev)}/>
            {taskCategoriesActive && (
                <CustomMultiSelector options={["fsssssssssssssssssssssssssssssssssssssssss", ...TASK_CATEGORIES]} selectedOptions={categoriesFilter} onChange={(value) => setCategoriesFilter(value as TaskCategory)}/>
            )}
            <Title text={'From'}/>
            <DateInput value={startDateFilter} onChange={setStartDateFilter}/>
            <Title text={'To'}/>
            <DateInput value={endDateFilter} onChange={setEndDateFilter}/>
            <Title text={'Created from'}/>
            <DateInput value={createdFromFilter} onChange={setCreatedFromFilter}/>
            <Title text={'Created to'}/>
            <DateInput value={createdToFilter} onChange={setCreatedToFilter}/>
            <Title text={'Sort by'}/>
            <CustomSelect value={sortValue} onChange={setSortValue} options={SORT_OPTIONS}/>
            <Title text={'Search'}/>
            <TextInput name={'search'} value={searchTermFilter} onChange={setSearchTermFilter}/>
            <Title text={'Utilities'}/>
            <NoStatusCheckBox text={'Task counter'} checked={showTaskCounter} onChange={setShowTaskCounter}/>
            <NoStatusCheckBox text={'Hot tasks'} checked={showHotTasks} onChange={setShowHotTasks}/>
            <NoStatusCheckBox text={'AI Chat'} checked={showAIChat} onChange={setShowAIChat}/>
            <NoStatusCheckBox text={'Remove block relations when blocker is Done'} checked={removeBlockRelationsOnDone} onChange={setRemoveBlockRelationsOnDone}/>
            <CustomButton children={"Clear filters"} onClick={handleClearFilters} style={{ margin: '12px 0' }}/>
        </div>
    );
};
export default ProjectFilters;