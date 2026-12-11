import { useProfileStore } from "../../store/profileStore";
import ProjectCardSkeleton from "./ProjectCardSkeleton";
import styles from './ProjectSkeleton.module.css';

interface ProjectsSkeletonProps {
    count?: number;
}

const ProjectsSkeleton = ({ count }: ProjectsSkeletonProps) => {
    const theme = useProfileStore((state) => state.profile?.theme);

    return (
        <div className={styles.wrapper} style={{ backgroundColor: theme }}>
            <div className={styles.container}>
                {Array.from({ length: count || 10}).map((_, index) => (
                    <ProjectCardSkeleton key={index}/>
                ))}
            </div>
        </div>
    );
}

export default ProjectsSkeleton;