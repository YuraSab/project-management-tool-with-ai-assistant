export const formatOptionLabel = (option: string): string => {
    if (option === "none" || option === "") return "";
    return option
        .replace(/[_-]+/g, " ")
        .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
        .replace(/\s+/g, " ")
        .trim();
};
