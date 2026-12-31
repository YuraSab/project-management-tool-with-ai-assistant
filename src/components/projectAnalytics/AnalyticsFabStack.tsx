import { CSSProperties, ReactNode } from "react";
import { FAB } from "../../ui";
import styles from "./ProjectAnalytics.module.css";

export interface AnalyticsFabItem {
    key: string;
    icon: ReactNode;
    onClick: () => void;
    title: string;
    ariaLabel?: string;
    format?: "filled" | "hollow" | "toggle";
    active?: boolean;
    /** Extra inline style — e.g. { "--local-color": "#3b82f6" } pins an accent glyph. */
    style?: CSSProperties & { [key: `--${string}`]: string | number };
    /** Defaults to true — lets callers scope buttons to a view without spacer slots. */
    visible?: boolean;
}

// Which right surface is open — drives the FAB group's horizontal offset so it
// never collides with a docked panel or the chat.
export type AnalyticsFabOffset = "none" | "panel" | "chat";

interface AnalyticsFabStackProps {
    /** Rendered top-to-bottom inside the fixed bottom-right column. */
    items: AnalyticsFabItem[];
    offset?: AnalyticsFabOffset;
}

const AnalyticsFabStack = ({ items, offset = "none" }: AnalyticsFabStackProps) => {
    const offsetClass = offset === "chat" ? styles.chatOpen : offset === "panel" ? styles.panelOpen : "";

    return (
        <div className={`${styles.fabGroup} ${offsetClass}`}>
            {items
                .filter(item => item.visible !== false)
                .map(item => (
                    <FAB
                        key={item.key}
                        style={{ position: "static", ...item.style }}
                        format={item.format}
                        active={item.active}
                        onClick={item.onClick}
                        title={item.title}
                        aria-label={item.ariaLabel ?? item.title}
                    >
                        {item.icon}
                    </FAB>
                ))}
        </div>
    );
};

export default AnalyticsFabStack;
