import { CSSProperties } from "react";
import { NavLink, NavLinkProps } from "react-router-dom"
import { useProfileStore } from "../../store/profileStore";
import { HighlightColor, Theme } from "../../types/user";
import { getColor } from "../../utils/colorThemeSelector";
import styles from "./CustomNavLink.module.css";

interface CustomNavLinkProps extends NavLinkProps {
    variant?: "text" | "container"
}

const CustomNavLink = ({ 
    to, 
    children, 
    onClick, 
    style,
    className,
    variant = "text",
    ...rest 

}: CustomNavLinkProps) => {
    const profile = useProfileStore((state) => state.profile);

    const getLinkStyles = ({ isActive }: { isActive: boolean }) => {
        const activeColor = getColor(profile?.highlightColor || HighlightColor.Purple);
        const inactiveColor = profile?.theme === Theme.White ? Theme.Black : Theme.White;
        const userCustomStyle = typeof style === "function" ? style({ isActive, isPending: false, isTransitioning: false }) : style;

        return {
            color: variant === "text" ? (isActive ? activeColor : inactiveColor) : undefined,
            "--active-color": activeColor,
            ...userCustomStyle
        } as CSSProperties;
    };

    return (
        <NavLink
            to={to}
            onClick={onClick}
            style={getLinkStyles}
            className={({ isActive }) => {
                const extraClass = typeof className === "function"
                    ? className({ isActive, isPending: false, isTransitioning: false })
                    : className;

                return [
                    variant === "container" ? styles.containerLink : styles.textLink,
                    isActive ? styles.active : "",
                    extraClass ?? "",
                ].filter(Boolean).join(" ");
            }}
            {...rest}
        >
            { children }
        </NavLink>
    );
};

export default CustomNavLink;