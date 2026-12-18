// Small shared helpers for localStorage-backed services.
// All helpers fail silently — persisted UI preferences are non-critical.

export const readJson = <T>(key: string): T | null => {
    try {
        const raw = localStorage.getItem(key);
        if (!raw) return null;
        return JSON.parse(raw) as T;
    } catch {
        return null;
    }
};

export const writeJson = (key: string, value: unknown): void => {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        // storage unavailable (private mode / quota)
    }
};

export const removeKey = (key: string): void => {
    try {
        localStorage.removeItem(key);
    } catch {
        // storage unavailable
    }
};
