import React from "react";
import { useProfileStore } from "../../store/profileStore";
import styles from "./Loader.module.css";

type LoaderVariant = "fullscreen" | "section";

interface LoaderProps {
    label?: string | null;
    variant?: LoaderVariant;
    className?: string;
}

const Loader = ({
    label,
    variant = "fullscreen",
    className,
}: LoaderProps) => {
    const theme = useProfileStore((state) => state.profile?.theme);

    const style = theme
        ? ({ "--loader-accent": theme } as React.CSSProperties)
        : undefined;

    return (
        <div
            className={`${styles.wrapper} ${styles[variant]} ${className ?? ""}`}
            style={style}
            role="status"
            aria-live="polite"
            aria-busy="true"
        >
            <div className={styles.spinner} />
            {label && <p className={styles.label}>{label}</p>}
        </div>
    );
};

export default Loader;