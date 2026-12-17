import { collection, deleteDoc, doc, getDocs, setDoc, writeBatch } from "firebase/firestore";
import { db } from "../firebase";
import { DiagramConfig, DiagramMetric } from "../types/projectAnalytics";

// Project Analytics diagrams are stored as individual documents in the
// project-scoped subcollection: projects/{projectId}/analyticsDiagrams/{diagramId}
// (Firestore paths must alternate collection/document — a nested
// "analytics/diagrams" pair would be an invalid document path.)
// Personal ordering/visibility overrides live in localStorage
// (see src/utils/diagramPreferences.ts).

const diagramsCollection = (projectId: string) =>
    collection(db, "projects", projectId, "analyticsDiagrams");

const diagramDoc = (projectId: string, diagramId: string) =>
    doc(db, "projects", projectId, "analyticsDiagrams", diagramId);

// Firestore rejects `undefined` field values — normalize payloads before writing.
const sanitizeForFirestore = (diagram: DiagramConfig): DiagramConfig =>
    JSON.parse(JSON.stringify(diagram)) as DiagramConfig;

// Metrics that were removed (e.g. "deadlines_by_member") fall back to "status"
// so older saved diagrams never crash the chart renderer.
const DIAGRAM_METRICS: readonly DiagramMetric[] = [
    "status", "member", "category", "type", "priority", "deadlines_overall",
];

const isDiagramMetric = (value: unknown): value is DiagramMetric =>
    typeof value === "string" && (DIAGRAM_METRICS as readonly string[]).includes(value);

const sanitizeDiagram = (raw: unknown, id: string): DiagramConfig => {
    const data = (typeof raw === "object" && raw !== null ? raw : {}) as Omit<DiagramConfig, "id" | "metric"> & { metric?: unknown };
    return {
        ...data,
        id,
        metric: isDiagramMetric(data.metric) ? data.metric : "status",
        createdAt: typeof data.createdAt === "number" ? data.createdAt : 0,
    } as DiagramConfig;
};

export const getProjectDiagrams = async (projectId: string): Promise<DiagramConfig[]> => {
    if (!projectId) return [];
    const snap = await getDocs(diagramsCollection(projectId));
    return snap.docs
        .map(d => sanitizeDiagram(d.data(), d.id))
        .sort((a, b) => a.createdAt - b.createdAt);
};

export const createProjectDiagram = async (projectId: string, diagram: DiagramConfig): Promise<void> => {
    await setDoc(diagramDoc(projectId, diagram.id), sanitizeForFirestore(diagram));
};

export const updateProjectDiagram = async (projectId: string, diagram: DiagramConfig): Promise<void> => {
    await setDoc(diagramDoc(projectId, diagram.id), sanitizeForFirestore(diagram));
};

export const deleteProjectDiagram = async (projectId: string, diagramId: string): Promise<void> => {
    await deleteDoc(diagramDoc(projectId, diagramId));
};

// Bulk write used only for initial seeding: upserts every diagram and removes
// any stored documents that are no longer part of the provided list.
export const saveProjectDiagrams = async (projectId: string, diagrams: DiagramConfig[]): Promise<void> => {
    if (!projectId) return;
    const col = diagramsCollection(projectId);
    const snap = await getDocs(col);
    const keepIds = new Set(diagrams.map(d => d.id));
    const batch = writeBatch(db);
    snap.docs.forEach(d => {
        if (!keepIds.has(d.id)) batch.delete(d.ref);
    });
    diagrams.forEach(d => {
        batch.set(doc(col, d.id), sanitizeForFirestore(d));
    });
    await batch.commit();
};
