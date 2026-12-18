// ========= UTIL FOR FILTERING CLASSNEMES ========
type ClassElement = string | false | undefined | null;
type ClassList = Array<ClassElement>;

export function cn(...classes: ClassList): string {
    return classes
        .filter(Boolean)
        .join(" ");
}