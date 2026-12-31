import React, { ButtonHTMLAttributes } from 'react';
import { useProfileStore } from "../../store/profileStore";
import { HighlightColor, Theme } from "../../types/user";
import { getColorThemeVariables } from "../../utils/colorThemeSelector";
import styles from './Fab.module.css';

interface FabProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    format?: 'filled' | 'hollow' | 'toggle',
    // lights up the 'toggle' variant (neutral -> accent glow); ignored by other formats
    active?: boolean,
}

const Fab = (
    { children, format = 'filled', active = false, className = '', style, onClick, ...props }: FabProps
) => {
    const profile = useProfileStore((state) => state.profile);
    const activeColor = profile?.highlightColor ?? HighlightColor.Purple;
    const activeTheme = profile?.theme ?? Theme.White;
    const colorVariables = getColorThemeVariables(activeColor);

    return (
        <button
            onClick={onClick}
            type={'button'}
            className={`${styles.fab} ${styles[format]} ${format === 'toggle' && active ? styles.toggleActive : ''} ${className}`}
            style={{
                ...colorVariables,
                '--local-theme-color': activeTheme,
                // ink glyphs on accent fills: white in light, black in dark
                '--local-ink': activeTheme === Theme.Black ? '#000' : '#fff',
                ...style
            } as React.CSSProperties}
            {...props}
        >
            {children}
        </button>
    );
};

export default Fab;