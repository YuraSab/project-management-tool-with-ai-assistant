import React, { useCallback } from "react";
import { X } from "lucide-react";
import { switchRightPanelView } from "../../../utils/panelManager";
import styles from "./RightPanelHeader.module.css";
import { cn } from "../../../utils/cn";
import ActiveIconWrapper from "../../activeIcon/ActiveIconWrapper";

interface RightPanelHeaderProps {
    taskTitle: string,
    onClose?: () => void,
    fullWidth?: boolean,
}

const RightPanelHeader = ({taskTitle, onClose, fullWidth}: RightPanelHeaderProps) => {
    const handleClose = useCallback(() => {
        if (onClose) onClose();
        else switchRightPanelView('closeAll');
    }, [onClose])

    return (
        <div className={cn(styles.titleBlock, fullWidth && styles.titleBlockFull)}>
            <h1>{taskTitle}</h1>
            <div className={styles.controlIcons}>
            <ActiveIconWrapper
                onClick={handleClose}
                ariaLabel="Close panel"
            >
                <X size={34}/>
            </ActiveIconWrapper>
            </div>
        </div>
    );
};

RightPanelHeader.displayName = "RightPanelHeader";

export default React.memo(RightPanelHeader);