import { doc, getDoc, updateDoc } from "firebase/firestore";
import { db } from "../firebase";
import { DiagramConfig } from "../types/projectAnalytics";

interface ProjectDiagramsData {
    diagrams?: DiagramConfig[];
}

export const getProjectDiagrams = async (projectId: string): Promise<DiagramConfig[] | null> => {
    if (!projectId) return null;
    const projectSnap = await getDoc(doc(db, "projects", projectId));
    if (!projectSnap.exists()) return null;
    const data = projectSnap.data() as ProjectDiagramsData;
    return Array.isArray(data.diagrams) ? data.diagrams : null;
};

export const saveProjectDiagrams = async (projectId: string, diagrams: DiagramConfig[]): Promise<void> => {
    if (!projectId) return;
    await updateDoc(doc(db, "projects", projectId), { diagrams });
};
