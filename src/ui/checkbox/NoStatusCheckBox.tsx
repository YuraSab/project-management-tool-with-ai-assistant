import React, { useRef } from "react";
import NoStatusText from "../noStatusText/NoStatusText.tsx";
import styles from "./NoStatusCheckBox.module.css";

interface StatusCheckBoxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
    text: string,
    checked: boolean,
    onChange: (checked: boolean) => void,
    name?: string,
}

const NoStatusCheckBox = (
    { text, checked, onChange, style, className, name = "status checkbox", ...props }: StatusCheckBoxProps
) => {
    const inputRef = useRef<HTMLInputElement>(null);

    const handleBadgeClick = (e: React.MouseEvent<HTMLSpanElement>) => {
        e.stopPropagation();
        inputRef.current?.click();
    };

    return (
        <div className={styles.wrapper}>
            <input
                ref={inputRef}
                type="checkbox"
                checked={checked}
                onChange={(e) => onChange(e.target.checked)}
                name={name}
                style={style}
                className={`${styles.checkbox} ${className ?? ""}`}
                {...props}
            />
            <span
                onClick={handleBadgeClick}
                className={styles.badge}
            >
                <NoStatusText text={text} />
            </span>
        </div>
    );
}
    


export default NoStatusCheckBox;