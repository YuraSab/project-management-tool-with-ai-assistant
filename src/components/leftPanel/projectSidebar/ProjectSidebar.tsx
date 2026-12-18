import React, { lazy, Suspense } from "react";
import { Settings } from "lucide-react";
import { Role } from "../../../types/user";
import { useProjectControlStore } from "../../../store/projectControlStore";
import { useProfileStore } from "../../../store/profileStore";
import BurgerMenu from "../../burgerMenu/BurgerMenu";
import ActiveIconWrapper from "../../activeIcon/ActiveIconWrapper";
import styles from "./ProjectSidebar.module.css";

const LeftPanelInfoBlock = lazy(() => import("../projectFilters/ProjectFilters"));
const LeftPanelSettings = lazy(() => import("../projectSettings/ProjectSettings"));

const ProjectSidebar: React.FC = () => {
    const profile = useProfileStore((state) => state.profile);
    const setIsLeftPanelActive = useProjectControlStore((state) => state.setIsLeftPanelActive);
    const isProjectSettingsActive = useProjectControlStore((state) => state.isProjectSettingsActive);
    const setIsProjectSettingsActive = useProjectControlStore((state) => state.setIsProjectSettingsActive);

    return (
        <aside className={styles.main} style={{backgroundColor: profile?.theme}}>
            <nav className={styles.navigation}>
                <BurgerMenu onClick={() => setIsLeftPanelActive(false)} ariaLabel="Close left panel"/>
                {profile?.role !== Role.Member && (
                    <ActiveIconWrapper onClick={setIsProjectSettingsActive} ariaLabel={isProjectSettingsActive ? "Open project filters" : "Open project edit"}>
                        <Settings size={28}/>
                    </ActiveIconWrapper>
                )}
            </nav>
            <div className={`${styles.contentArea} hideScrollbar`}>
                <Suspense fallback={null}>
                    {isProjectSettingsActive ? <LeftPanelSettings/> : <LeftPanelInfoBlock/>}
                </Suspense>
            </div>
        </aside>
    );
};

export default ProjectSidebar;