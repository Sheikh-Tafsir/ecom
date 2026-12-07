import {Suspense} from 'react';
import {Outlet, Navigate, useLocation} from 'react-router-dom'

import NavigationBar from '@/common/NavigationBar.jsx';
import {useUserStore} from '@/store/useUserStore';
import Footer from "@/common/Footer.jsx";
import SupportLauncher from '@/components/common/SupportLauncher.jsx';
import {hasPermission} from "@/utils/AuthUtils";
import {PageContentSkeleton} from "@/components/common/RouteShellSkeleton";

const ProtectedRoute = ({allowedPermissions}) => {
    const location = useLocation();
    const user = useUserStore(state => state.user);
    const isLoading = useUserStore(state => state.isLoading);

    if (isLoading) {
        return (
            <div className="min-h-screen flex flex-col bg-slate-50">
                <NavigationBar/>
                <main className="flex-1 pb-8">
                    <PageContentSkeleton/>
                </main>
            </div>
        );
    }
    
    if (!user) {
         return (
            <Navigate
                to="/auth/login"
                state={{ from: location }}
                replace
            />
        );
    }

    if (allowedPermissions && allowedPermissions.length > 0) { 
        if (!hasPermission(user, allowedPermissions)) {
            return (
                <Navigate to="/not-found"/>
            );
        }
    }

    const hideFooter =
        location.pathname == "/chats" ||
        location.pathname.startsWith("/chats/");

    return (
        <div className="min-h-screen flex flex-col bg-slate-50">
            <NavigationBar/>
                <main className="flex-1 pb-8">
                    <Suspense fallback={<PageContentSkeleton/>}>
                        <Outlet/>
                    </Suspense>
                </main>
            {!hideFooter && <Footer />}
            <SupportLauncher/>
        </div>
    )
}

export default ProtectedRoute