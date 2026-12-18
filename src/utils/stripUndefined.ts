// Recursively removes `undefined` fields without mutating the input.
// Used before Firestore writes, which reject `undefined` values.
export const stripUndefined = <T>(value: T): T => {
    if (Array.isArray(value)) return value.map(stripUndefined) as T;
    if (typeof value === "object" && value !== null) {
        return Object.fromEntries(
            Object.entries(value as Record<string, unknown>)
                .filter(([, v]) => v !== undefined)
                .map(([k, v]) => [k, stripUndefined(v)])
        ) as T;
    }
    return value;
};
