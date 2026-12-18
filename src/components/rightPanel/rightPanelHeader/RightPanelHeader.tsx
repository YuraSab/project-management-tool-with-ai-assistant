import React, { useCallback } from "react";
import { X } from "lucide-react";
import { switchRightPanelView } from "../../../utils/panelManager";
import styles from "./RightPanelHeader.module.css";
import ActiveIconWrapper from "../../activeIcon/ActiveIconWrapper";

interface RightPanelHeaderProps {
    taskTitle: string,
}

const RightPanelHeader = ({taskTitle}: RightPanelHeaderProps) => {
    const handleClose = useCallback(() => {
        switchRightPanelView('closeAll');
    }, [])

    return (
        <div className={styles.titleBlock}>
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