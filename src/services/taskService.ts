import { collection, getDocs, query, where, doc, updateDoc, addDoc, deleteDoc, getDoc, arrayRemove } from "firebase/firestore";
import { db } from "../firebase";
import { Task } from "../types/task";

export type CreateTaskPayload = Omit<Task, 'id'>;
export type UpdateTaskPayload = Partial<Task> & { id: string };

export const getTasks = async (projectId: string): Promise<Task[]> => {
    if ( !projectId ) return [];

    const tasksRef = collection(db, 'tasks');
    const tasksQuery = query(tasksRef, where('projectId', '==', projectId));
    const tasksSnap = await getDocs(tasksQuery);

    return tasksSnap.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
        blockedBy: Array.isArray(doc.data().blockedBy) ? doc.data().blockedBy : [],
    })) as Task[];
};

export const getTask = async (taskId: string): Promise<Task | null> => {
    if ( !taskId ) return null;

    try {
        const taskRef = doc(db, 'tasks', taskId);
        const taskSnap = await getDoc(taskRef);
        if (!taskSnap.exists()) return null;

        return {
            id: taskSnap.id,
            ...taskSnap.data(),
            blockedBy: Array.isArray(taskSnap.data().blockedBy) ? taskSnap.data().blockedBy : [],
        } as Task;
    } catch (error) {
        console.error("Failed to fetch task:", error);
        return null;
    }
};

export const createTask = async (task: CreateTaskPayload): Promise<Task> => {
    const tasksCol = collection(db, 'tasks');
    const taskSnap = await addDoc(tasksCol, task);
    return {
        id: taskSnap.id,
        ...task
    };
};

export const updateTask = async (task: UpdateTaskPayload): Promise<void> => {
    const { id, ...updateData } = task;
    const taskRef = doc(db, 'tasks', id);
    return await updateDoc(taskRef, updateData);
};

// Removes `blockerId` from blockedBy of every task that references it,
// preventing dangling relations (task ids are globally unique).
export const removeTaskAsBlocker = async (blockerId: string): Promise<void> => {
    const tasksRef = collection(db, 'tasks');
    const dependentsQuery = query(tasksRef, where('blockedBy', 'array-contains', blockerId));
    const dependentsSnap = await getDocs(dependentsQuery);
    await Promise.all(
        dependentsSnap.docs.map((d) => updateDoc(d.ref, { blockedBy: arrayRemove(blockerId) }))
    );
};

export const deleteTask = async (taskId: string): Promise<void> => {
    const taskRef = doc(db, 'tasks', taskId);
    await deleteDoc(taskRef);
    try {
        await removeTaskAsBlocker(taskId);
    } catch (error) {
        console.error("Failed to clean blocker relations:", error);
    }
};

export const updateTasks__TEST = async (): Promise<void> => {
    try {
        console.log("🚀 Start Migration...");
        const tasksRef = collection(db, 'tasks');
        const tasksSnap = await getDocs(tasksRef);
        // let updatedCount = 0;

        console.log(`📊 Усього тасок у базі: ${tasksSnap.docs.length}`);
        tasksSnap.docs.forEach((taskDoc) => {
            const data = taskDoc.data();
            console.log(`ID: [${taskDoc.id}] | Title: "${data.title}" | updatedAt:`, data.updatedAt);
        });

        // const now = new Date().toISOString(); // Поточний час для ініціалізації дат
        // const targetCreatorId = 'nmt7XA4CQUQtSQlItj0B35Qitkx2';

        // for (const taskDoc of tasksSnap.docs) {
            // const data = taskDoc.data();
            // const taskRef = doc(db, 'tasks', taskDoc.id);
            // ---- Category ----
            // if (data.type === undefined || data.category === undefined) {
            //     await updateDoc(taskRef, {
            //         type: data.type ?? 'none',
            //         category: data.category ?? 'none'
            //     });
            //     updatedCount++;
            // }
            // const targetCreatorId = 'nmt7XA4CQUQtSQlItj0B35Qitkx2';
            // if (data.creatorId === undefined) {
            //     await updateDoc(taskRef, 'creatorId', targetCreatorId);
            //     updatedCount++
            // }

            // ---- updatedAt ----
            // const updates: Record<string, any> = {};
            // if (data.updatedAt === undefined) {
            //     updates.updatedAt = now;
            // }
            // // Якщо для цієї таски немає поля updatedAt, оновлюємо її
            // if (Object.keys(updates).length > 0) {
            //     await updateDoc(taskRef, updates);
            //     updatedCount++;
            //     console.log(`📝 Added updatedAt to task [${taskDoc.id}]:`, updates.updatedAt);
            // }
        // }
        // console.log(`⚙️ Updated tasks: ${updatedCount}`);
    } catch (error) {
        console.error("❌ Migration error:", error);
    }
    finally {
        console.log('✅ End Migration!');
    }
};