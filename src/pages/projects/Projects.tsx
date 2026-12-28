import { useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import { useUserProjects } from "../../hooks/users/useUserProjects";
import { useAuthStore } from "../../store/authStore";
import { FAB } from "../../ui";
import ProjectCard from "../../components/projectCard/ProjectCard";
import ProjectsSkeleton from "../../components/projectCard/ProjectsSkeleton";
import Error from "../../components/error/Error";
import styles from "./Projects.module.css";

const Projects = () => {
    const navigate = useNavigate();
    const user = useAuthStore((state) => state.user)
    const { data: projects, isPending, isError } = useUserProjects(user?.uid ?? "");

    if (isPending) return <ProjectsSkeleton/>;
    if (isError) return <Error type={'server_crash'}/>;

    return (
        <div className={styles.main}>
            {projects && projects.length > 0
                ? projects.map(p => <ProjectCard project={p} key={p.id}/>)
                : <Error type={'not_found'}/>
            }
            <FAB onClick={() => navigate('/projects/create')}>
                <Plus size={36} />
            </FAB>
        </div>
    );
};

export default Projects;