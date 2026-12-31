import { RiskSeverity } from "./risk";

// ======== CONTEXT (built by services/riskChatContext.ts) ========

export interface RiskChatRiskItem {
    id: string; // RiskCategory
    severity: RiskSeverity;
    title: string;
    description: string;
    recommendation: string;
    count: number;
}

export interface RiskChatTask {
    id: string;
    title: string;
    status: string;
    priority?: string;
    /** ISO date (YYYY-MM-DD) or null when the task has no deadline. */
    endDate?: string | null;
    assigneeIds: string[];
}

export interface RiskChatMember {
    id: string; // uid
    displayName: string;
}

export interface RiskChatContext {
    project: {
        id: string;
        title: string;
        description: string;
    };
    risks: RiskChatRiskItem[];
    /** Only tasks currently flagged by at least one risk — the fix targets. */
    tasks: RiskChatTask[];
    members: RiskChatMember[];
}

// ======== DRAFT MUTATIONS (preview only — Step 6 executes) ========

export type RiskDraftField = "status" | "priority" | "deadline" | "assignee" | "check_in";

export interface RiskDraftChange {
    field: RiskDraftField;
    from: string;
    to: string;
}

export interface RiskTaskDraft {
    taskId: string;
    taskTitle: string;
    summary: string;
    changes: RiskDraftChange[];
}

// same lifecycle as analytic action items — pending → applied/failed/cancelled
export type RiskDraftItemStatus = "pending" | "applied" | "failed" | "cancelled";

export interface RiskDraftItem {
    draft: RiskTaskDraft;
    status: RiskDraftItemStatus;
}

// ======== RESPONSE ENVELOPE ========

/** One-shot draft prompt injected by Fix buttons — consumed once, then cleared. */
export interface RiskDraftPrompt {
    text: string;
    nonce: number;
}

export interface RiskChatResponse {
    message: string;
    drafts?: RiskTaskDraft[];
    /** Subtle UI hint, e.g. when proposed drafts were all invalid. */
    warning?: string;
}
