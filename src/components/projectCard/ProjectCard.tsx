import React, {useCallback } from "react";
import { NavLink } from "react-router-dom";
import { useShallow } from "zustand/react/shallow";
import { HighlightColor, Theme } from "../../types/user";
import { Project } from "../../types/project";
import { useProfileStore } from "../../store/profileStore";
import { useProjectControlStore } from "../../store/projectControlStore";
import styles from "./ProjectCard.module.css";

interface ProjectCardProps {
    project: Project
}

const ProjectCard = React.memo(({project}: ProjectCardProps) => {
    const {
        selectedProjectId,  setSelectedProject,
        closePanels,
    } = useProjectControlStore(useShallow((state) => ({
        selectedProjectId: state.selectedProject?.id, 
        setSelectedProject: state.setSelectedProject,
        closePanels: state.closePanels,
    })));
    const highlightColor = useProfileStore((state) => state.profile?.highlightColor);
    const theme = useProfileStore((state) => state.profile?.theme);

    const activeHighlight = highlightColor ?? HighlightColor.Purple;
    const isDark = theme === Theme.Black;
    
    const handleSelect = useCallback(() => {
        if (project.id !== selectedProjectId) {
            closePanels();
        }
        setSelectedProject(project);
    }, [project, selectedProjectId, closePanels, setSelectedProject]);

    return (
        <NavLink
            to={`/projects/${project.id}`}
            onClick={handleSelect}
            className={({ isActive }) => 
                [
                    styles.element,
                    styles[activeHighlight],
                    isActive ? styles.active : "",
                    isDark ? styles.dark : ""
                ]
                .filter(Boolean).join(" ")
            }
        >
            <h3>{project.title}</h3>
            <p>{project.description}</p>
        </NavLink>
    );
});

ProjectCard.displayName = "ProjectCard";

export default ProjectCard;