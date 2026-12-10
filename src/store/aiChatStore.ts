import { create } from "zustand";
import { Task } from "../types/task";
import { Sender } from "../types/aiChat";

export const INITIAL_MESSAGE: AIChatMessage = {
    id: '1',
    role: Sender.model,
    text: 'Hi! I’m your AI assistant. How can I help with the project?',
    timestamp: Date.now(),
};

export enum AIChatActionType {
    CREATE_TASK = 'CREATE_TASK',
    UPDATE_TASK = 'UPDATE_TASK',
    DELETE_TASK = 'DELETE_TASK',
}

export interface AIChatAction {
    title: string,
    type: AIChatActionType,
    payload: Partial<Task>
}

export interface ProjectSummary {
    totalTasks: number;
    completedPercent: number;
    todoCount: number;
    inProgressCount: number;
    doneCount: number;
    attentionTasks: {
        id: string;
        title: string;
        reason: string;
        status: string;
        priority: string;
    }[];
    recommendations: string[];
}

export type AIActionStatus = 'applied' | 'cancelled';

export interface AIChatMessage {
    id: string,
    role: Sender,
    text: string,
    pendingActions?: AIChatAction[],
    actionStatus?: AIActionStatus,
    summary?: ProjectSummary;
    timestamp: number,
}

interface AIChatState {
    messages: AIChatMessage[],
    setMessages: (messages: AIChatMessage[]) => void,
    addMessage: (message: Omit<AIChatMessage, 'id' | 'timestamp'>) => void,
    clearChat: () => void,
    updateMessageActions: (id: string, actions: AIChatAction[]) => void,
    isAIChatOpened: boolean,
    hydratedKey: string | null,
    setHydratedKey: (value: string | null) => void,
    setIsAIChatOpened: (value: boolean) => void,
    setMessageActionStatus: (id: string, status: AIActionStatus) => void,
}

export const useAIChatStore = create<AIChatState>((set) => ({
    messages: [INITIAL_MESSAGE],
    setMessages: (messages) => set({ messages }),
    addMessage: (msg) => set((state) => ({
        messages: [...state.messages, { ...msg, id: Date.now().toString(), timestamp: Date.now(), }]
    })),
    clearChat: () => set({ messages: [INITIAL_MESSAGE] }),
    updateMessageActions: (id, actions) => set((state) => ({
        messages: state.messages.map(m => m.id === id ? { ...m, pendingActions: actions } : m)
    })),
    hydratedKey: null,
    setHydratedKey: (key) => set({ hydratedKey: key }),
    isAIChatOpened: false,
    setIsAIChatOpened: (value) => set({ isAIChatOpened: value }),
    setMessageActionStatus: (id, status) => set((state) => ({
        messages: state.messages.map((m) =>
            m.id === id ? { ...m, actionStatus: status } : m
        )
    })),
}));