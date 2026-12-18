import { AlignJustify, X } from "lucide-react";
import ActiveIconWrapper from "../activeIcon/ActiveIconWrapper";

type BurgerMenuVariant = "static" | "toggle";

interface BurgerMenuProps {
    onClick: () => void,
    ariaLabel: string,
    isOpen?: boolean,
    size?: number,
    className?: string,
    variant?: BurgerMenuVariant,
}

const BurgerMenu = ({ 
    onClick, ariaLabel, isOpen, size=28, className, variant = "static" }: BurgerMenuProps
) => {
    const ContentIcon = (variant === "static" || !isOpen)
        ? AlignJustify
        : X;
    
    return (
        <ActiveIconWrapper
            onClick={onClick}
            ariaLabel={ariaLabel}
            className={className}
        >
            <ContentIcon size={size}/>
        </ActiveIconWrapper>
    );
}

export default BurgerMenu;