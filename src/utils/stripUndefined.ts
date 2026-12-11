export const stripUndefined = <T>(value: T): T => {
    if (Array.isArray(value)) {
        return value
            .filter((e) => e !== undefined)
            .map((e) => stripUndefined(e)) as T;
    }
    if (typeof value === "object" && value !== null) {
        const cleaned: Record<string, unknown> = {};
        for (let [k, v] of Object.entries(value   )) {
            if (v !== undefined)
                cleaned[k] = stripUndefined(v);
        }
        return cleaned as T;
    }
    return value;
}