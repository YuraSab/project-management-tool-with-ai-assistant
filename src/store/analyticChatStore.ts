import { create } from "zustand";
import { Sender } from "../types/aiChat";
import { AnalyticChatAction } from "../types/analyticChat";
import { RiskDraftItem, RiskDraftItemStatus } from "../types/riskChat";

export const ANALYTIC_INITIAL_MESSAGE: AnalyticChatMessage = {
    id: '1',
    role: Sender.model,
    text: 'Hi! I’m your analytics assistant. Ask me about project diagrams or describe one you want me to create.',
    timestamp: Date.now(),
};

export type AnalyticActionItemStatus = 'pending' | 'applied' | 'failed' | 'cancelled';

export interface AnalyticActionItem {
    action: AnalyticChatAction,
    status: AnalyticActionItemStatus,
}

export interface AnalyticChatMessage {
    id: string,
    role: Sender,
    text: string,
    actionItems?: AnalyticActionItem[],
    /** Risk-mode draft task mutations — preview payloads applied via Apply/Cancel. */
    draftItems?: RiskDraftItem[],
    /** Subtle warning surfaced under the bubble (e.g. invalid actions dropped). */
    hint?: string,
    timestamp: number,
}

interface AnalyticChatState {
    messages: AnalyticChatMessage[],
    setMessages: (messages: AnalyticChatMessage[]) => void,
    addMessage: (message: Omit<AnalyticChatMessage, 'id' | 'timestamp'>) => void,
    clearChat: () => void,
    hydratedKey: string | null,
    setHydratedKey: (value: string | null) => void,
    updateActionStatus: (messageId: string, actionIndex: number, status: AnalyticActionItemStatus) => void,
    updateDraftStatus: (messageId: string, draftIndex: number, status: RiskDraftItemStatus) => void,
}

export const useAnalyticChatStore = create<AnalyticChatState>((set) => ({
    messages: [ANALYTIC_INITIAL_MESSAGE],
    setMessages: (messages) => set({ messages }),
    addMessage: (msg) => set((state) => ({
        messages: [...state.messages, { ...msg, id: Date.now().toString(), timestamp: Date.now(), }]
    })),
    clearChat: () => set({ messages: [ANALYTIC_INITIAL_MESSAGE] }),
    hydratedKey: null,
    setHydratedKey: (key) => set({ hydratedKey: key }),
    updateActionStatus: (messageId, actionIndex, status) => set((state) => ({
        messages: state.messages.map((m) =>
            m.id === messageId && m.actionItems
                ? {
                    ...m,
                    actionItems: m.actionItems.map((item, i) =>
                        i === actionIndex ? { ...item, status } : item
                    ),
                }
                : m
        )
    })),
    updateDraftStatus: (messageId, draftIndex, status) => set((state) => ({
        messages: state.messages.map((m) =>
            m.id === messageId && m.draftItems
                ? {
                    ...m,
                    draftItems: m.draftItems.map((item, i) =>
                        i === draftIndex ? { ...item, status } : item
                    ),
                }
                : m
        )
    })),
}));
