import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import ProtectedRoute from '../../hooks/route/ProtectedRoute';
import Login from '../../pages/login/Login';
import Register from '../../pages/register/Register';
import People from '../../pages/people/People';
import Project from '../../pages/project/Project';
import Projects from '../../pages/projects/Projects';
import CreateProject from '../../pages/createProject/CreateProject';
import Profile from "../../pages/profile/Profile";
import {Role} from "../../types/user";

const ALLOWED_ROLES = {
    ALL: [Role.Admin, Role.Manager, Role.Member],
    NON_MEMBERS: [Role.Admin, Role.Manager],
    ONLY_ADMINS: [Role.Admin]
};

// Bare /projects/:id keeps working — canonical board URL, query params preserved
// (e.g. ?taskId= deep links into TaskEdit).
const ProjectBoardRedirect = () => {
    const { projectId } = useParams();
    const location = useLocation();
    return <Navigate to={`/projects/${projectId}/board${location.search}`} replace />;
};

const RouteLayout = () => (
    <Routes>
        <Route path="/login" element={<Login/>}/>
        <Route path="/register" element={<Register/>}/>
        <Route element={<ProtectedRoute allowedRoles={ALLOWED_ROLES.ALL}/>}>
            <Route path="/" element={<Projects/>}/>
            <Route path="/projects" element={<Projects/>}/>
            <Route path="/projects/:projectId" element={<ProjectBoardRedirect/>}/>
            <Route path="/projects/:projectId/board" element={<Project/>}/>
            <Route path="/projects/:projectId/analytic" element={<Project/>}/>
            <Route path="/projects/:projectId/risks" element={<Project/>}/>
            <Route path="/people" element={<People/>}/>
            <Route path="/projects/create" element={<CreateProject/>}/>
            <Route path="/profile" element={<Profile/>}/>
        </Route>
        <Route element={<ProtectedRoute allowedRoles={ALLOWED_ROLES.NON_MEMBERS}/>}>
        </Route>
        <Route element={<ProtectedRoute allowedRoles={ALLOWED_ROLES.ONLY_ADMINS}/>}>
        </Route>
    </Routes>
);

export default RouteLayout;
