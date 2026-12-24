import { collection, deleteDoc, doc, getDocs, setDoc, writeBatch } from "firebase/firestore";
import { db } from "../firebase";
import { DIAGRAM_METRICS } from "../constants/projectAnalytics";
import { DiagramConfig, DiagramMetric } from "../types/projectAnalytics";
import { stripUndefined } from "../utils/stripUndefined";
import { normalizeDiagramFilters } from "../utils/projectAnalytics";

// Project Analytics diagrams are stored as individual documents in the
// project-scoped subcollection: projects/{projectId}/analyticsDiagrams/{diagramId}
// Personal ordering/visibility overrides live in localStorage
// (see src/localStorageServices/diagramPreferencesService.ts).

const diagramsCollection = (projectId: string) =>
    collection(db, "projects", projectId, "analyticsDiagrams");

const diagramDoc = (projectId: string, diagramId: string) =>
    doc(db, "projects", projectId, "analyticsDiagrams", diagramId);

// Firestore rejects `undefined` field values — strip them without mutating input.
// Filters are normalized first so preset-driven ranges never persist stale
// manual from/to dates alongside an active preset.
const sanitizeForFirestore = (diagram: DiagramConfig): DiagramConfig =>
    stripUndefined({ ...diagram, filters: normalizeDiagramFilters(diagram.filters) });

// Metrics that were removed (e.g. "deadlines_by_member") fall back to "status"
// so older saved diagrams never crash the chart renderer.
const isDiagramMetric = (value: unknown): value is DiagramMetric =>
    typeof value === "string" && (DIAGRAM_METRICS as readonly string[]).includes(value);

const sanitizeDiagram = (raw: unknown, id: string): DiagramConfig => {
    const data = (typeof raw === "object" && raw !== null ? raw : {}) as Omit<DiagramConfig, "id" | "metric" | "filters"> & { metric?: unknown };
    return {
        ...data,
        id,
        metric: isDiagramMetric(data.metric) ? data.metric : "status",
        filters: normalizeDiagramFilters((data as { filters?: unknown }).filters),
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
