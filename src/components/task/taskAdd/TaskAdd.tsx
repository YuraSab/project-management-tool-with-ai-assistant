import React, { useCallback, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { UserProfile } from "../../../types/user";
import { Task, TASK_CATEGORIES, TASK_PRIORITIES, TASK_STATUSES, TASK_TYPES, TaskCategory, TaskPriority, TaskStatus, TaskType } from "../../../types/task";
import { useProjectUsers } from "../../../hooks/project/useProjectUsers";
import { useProject } from "../../../hooks/project/useProject";
import { useCreateTask } from "../../../hooks/task/useCreateTask";
import { useTasks } from "../../../hooks/task/useTasks";
import { useProfileStore } from "../../../store/profileStore";
import { CustomForm, Title, FormTextInput, FormDateInput, FormTextarea, StatusSelect, CustomButton, MemberSelector, CustomSelect, SelectorBlock, CustomMultiSelector, NoStatusText } from '../../../ui';
import { Ban } from "lucide-react";
import { toast } from "../../../utils/toaster.ts";
import { isOverlayPanelViewport } from "../../../utils/isOverlayPanelViewport.ts";
import { useProjectControlStore } from "../../../store/projectControlStore.ts";
import RightPanelHeader from "../../rightPanel/rightPanelHeader/RightPanelHeader";
import AssignMembers from "../../asignMembers/AssignMembers";
import styles from "./TaskAdd.module.css";

type FormData = Pick<Task, 'title'| 'description'| 'status' | 'priority'> & {
    startDate: string, endDate: string, type: TaskType, category: TaskCategory, blockedBy: string[]
};

const INITIAL_TASK: FormData = {
    title: '', description: '',
    status: "todo", priority: 'none',
    startDate: '', endDate: '',
    type: 'none', category: 'none',
    blockedBy: [],
};

const TaskAdd = React.memo(() => {
    const { projectId } = useParams();
    const topRef = useRef<HTMLDivElement>(null);

    const profileId = useProfileStore((state) => state.profile?.uid);
    const closePanels = useProjectControlStore((state) => state.closePanels);

    const { data: project} = useProject(projectId || "");
    const { data: projectTasks} = useTasks(projectId || '', profileId || '');
    const { data: projectMembers} = useProjectUsers(project?.assignedMembers || []);
    const { mutate: createTask, isPending } = useCreateTask();

    const [formData, setFormData] = useState<FormData>(INITIAL_TASK);
    const [assignedMembersMap, setAssignedMembersMap] = useState<Map<string, UserProfile>>(new Map());
    const [addMembersActive, setAddMembersActive] = useState<boolean>(false);
    const [blockersActive, setBlockersActive] = useState<boolean>(false);

    const projectMembersMap = useMemo<Map<string, UserProfile>>(() => (
        new Map(projectMembers
            ? projectMembers.map(m => [m.uid, m])
            : []
        )
    ), [projectMembers]);

    const assignedMembersIds = useMemo(() => [...assignedMembersMap.keys()], [assignedMembersMap]);
    const assignedMembers: UserProfile[] = useMemo(() => [...assignedMembersMap.values()], [assignedMembersMap]);

    // A brand-new task can't be part of a cycle yet, so every project task is a valid blocker.
    const blockerOptions = useMemo(() => projectTasks ?? [], [projectTasks]);
    const taskTitles = useMemo(() => new Map(blockerOptions.map((t) => [t.id, t.title])), [blockerOptions]);

    const handleToggleBlocker = useCallback((blockerId: string) => {
        setFormData((prev) => ({
            ...prev,
            blockedBy: prev.blockedBy.includes(blockerId)
                ? prev.blockedBy.filter((id) => id !== blockerId)
                : [...prev.blockedBy, blockerId],
        }));
    }, []);

    const handleAssignMember = useCallback((member: UserProfile) => {
        setAssignedMembersMap((prev) => {
            const newMap = new Map(prev);
            if (newMap.has(member.uid))
                newMap.delete(member.uid);
            else
                newMap.set(member.uid, member);
            return newMap;
        });
    }, []);

    const handleChange = useCallback((event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const {name, value} = event.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
    }, []);

    const handleSubmit = () => {
        if (!projectId) return toast.error("No project found!");
        if (!formData.title) return toast.warning("Title is required!");
        const taskData: Partial<Task> = {
            title: formData.title, description: formData.description,
            status: formData.status, priority: formData.priority,
            projectId, creatorId: profileId,
            assignedMembers: assignedMembersIds,
            startDate: formData.startDate ? new Date(formData.startDate) : null,
            endDate: formData.endDate ? new Date(formData.endDate) : null,
            createdAt: new Date(), updatedAt: new Date(),
            type: formData.type ? formData.type : 'none',
            category: formData.category ? formData.category : 'none',
            blockedBy: formData.blockedBy,
        };
        createTask(taskData as Task, {
            onSuccess: () => {
                setFormData(INITIAL_TASK);
                setAssignedMembersMap(new Map());
                setAddMembersActive(false);
                setBlockersActive(false);
                if (isOverlayPanelViewport()) 
                    closePanels()
                else 
                    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
            },
        });
    };

    return (
        <CustomForm
            onSubmit={handleSubmit}
            disabled={isPending}
            className={styles.form}
            isDrawer={true}
        >
            <RightPanelHeader taskTitle={"Add task"}/>
            <div className={styles.rightPanelChild}>
                <div ref={topRef}/>
                <Title text={'Title:'}/>
                <FormTextInput name="title" value={formData.title} onChange={handleChange} required/>
                <Title text={'Description:'}/>
                <FormTextarea name="description" value={formData.description} onChange={handleChange}/>
                <Title text={'Members:'}/>
                <AssignMembers
                    assignedMembers={assignedMembers}
                    onSelectMembersActive={() => setAddMembersActive(!addMembersActive)}
                    maxIcons={2} iconSize={28}
                />
                {addMembersActive && (
                    <MemberSelector membersMap={projectMembersMap} selectedMembersIds={assignedMembersIds} clickAction={handleAssignMember} />
                )}
                <Title text={'Status:'}/>
                <StatusSelect<TaskStatus> name="status" value={formData.status} options={TASK_STATUSES} onChange={(status) => setFormData((prev) => ({ ...prev, status }))}/>
                <Title text={'Priority:'}/>
                <StatusSelect<TaskPriority> name="priority" value={formData.priority ?? 'none'} options={TASK_PRIORITIES} onChange={(priority) => setFormData((prev) => ({ ...prev, priority }))}/>
                <Title text={'Type'}/>
                <CustomSelect<TaskType> value={formData.type} onChange={(type) => setFormData((prev) => ({ ...prev, type }))} options={TASK_TYPES}/>
                <Title text={'Category'}/>
                <CustomSelect<TaskCategory> value={formData.category} onChange={(category) => setFormData((prev) => ({ ...prev, category }))} options={TASK_CATEGORIES}/>
                <Title text={'Blockers'}/>
                <SelectorBlock children={'Blockers'} onSelectorActive={() => setBlockersActive((prev) => !prev)}/>
                {blockersActive && (
                    blockerOptions.length > 0
                        ? <CustomMultiSelector
                            options={blockerOptions.map((t) => t.id)}
                            selectedOptions={formData.blockedBy}
                            onChange={handleToggleBlocker}
                            formatLabel={(id) => taskTitles.get(id) ?? id}
                            icon={<Ban style={{ color: 'var(--color-orange-dark, #ea580c)' }}/>}
                        />
                        : <NoStatusText text={'No available tasks'}/>
                )}
                <Title text={'Start date:'}/>
                <FormDateInput name={"startDate"} value={formData.startDate} onChange={handleChange}/>
                <Title text={'End date:'}/>
                <FormDateInput name={"endDate"} value={formData.endDate} onChange={handleChange}/>
                <CustomButton children={"Save changes"} style={{ width: "100%", marginTop: 16 }} disabled={isPending} type={'submit'}/>
            </div>
        </CustomForm>
    );
});

export default TaskAdd;