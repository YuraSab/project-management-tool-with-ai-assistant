import { memo, useState } from "react";
import { createDefaultDiagrams, DiagramConfig } from "../../types/projectAnalytics";
import { Task } from "../../types/task";
import { useProjectUsers } from "../../hooks/project/useProjectUsers";
import DiagramCard from "./DiagramCard";
import styles from "./ProjectAnalytics.module.css";

interface ProjectAnalyticsProps {
    tasks: Task[];
    memberIds: string[];
}

const ProjectAnalytics = ({ tasks, memberIds }: ProjectAnalyticsProps) => {
    const [diagrams] = useState<DiagramConfig[]>(() => createDefaultDiagrams());
    const { data: projectUsers } = useProjectUsers(memberIds);

    const visibleDiagrams = diagrams.filter(d => d.defaultVisible);

    return (
        <div className={styles.container}>
            {visibleDiagrams.length === 0 ? (
                <p className={styles.empty}>No diagrams to display.</p>
            ) : (
                <div className={styles.grid}>
                    {visibleDiagrams.map(diagram => (
                        <DiagramCard
                            key={diagram.id}
                            diagram={diagram}
                            tasks={tasks}
                            members={projectUsers ?? []}
                        />
                    ))}
                </div>
            )}
        </div>
    );
};

export default memo(ProjectAnalytics);
