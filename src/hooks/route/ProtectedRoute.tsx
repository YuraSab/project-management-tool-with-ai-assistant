import {Navigate, Outlet} from "react-router-dom";
import {useAuthStore} from "../../store/authStore";
import {useProfileStore} from "../../store/profileStore";
import {Role} from "../../types/user";
import Loader from "../../components/loader/Loader";

interface ProtectedRouteProps {
    allowedRoles?: Role[]
}

const ProtectedRoute = ({ allowedRoles }: ProtectedRouteProps) => {
    const user = useAuthStore((state) => state.user);
    const isUserLoading = useAuthStore((state) => state.isUserLoading);
    const profile = useProfileStore((state) => state.profile);

    if (isUserLoading)
      return <Loader label="User loading..."/>;
    if (!user)
      return <Navigate to={'/login'} replace />;
    if (!profile)
        return <Loader label="Profile loading..."/>;
    if (allowedRoles && !allowedRoles.includes(profile.role))
        return <Navigate to={'/'} replace />;
    return <Outlet/>;
};
  
export default ProtectedRoute;