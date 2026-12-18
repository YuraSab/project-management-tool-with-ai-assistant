import { CSSProperties, ReactNode } from "react";
import { useProfileStore } from "../../store/profileStore";
import { cn } from "../../utils/cn";
import styles from "./ActiveIconWrapper.module.css";

interface ActiveIconWrapperProps {
    onClick: () => void,
    ariaLabel: string,
    children: ReactNode,
    className?: string,
}

const ActiveIconWrapper = (
    { onClick, ariaLabel, children, className }: ActiveIconWrapperProps
) => {
    const highlightColor = useProfileStore((state) => state.profile?.highlightColor);
    const accentStyle = highlightColor
        ? ({ "--accent": `var(--color-${highlightColor})` } as CSSProperties)
        : undefined;

    return (
        <button
            type="button"
            onClick={onClick}
            aria-label={ariaLabel}
            className={cn(styles.activeIconWrapper, className)}
            style={accentStyle}
        >
            {children}
        </button>
    );
}

export default ActiveIconWrapper;