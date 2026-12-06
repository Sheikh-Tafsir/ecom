import {Suspense} from 'react'
import {Outlet} from 'react-router-dom'

import Footer from '@/common/Footer.jsx'
import NavigationBar from '@/common/NavigationBar.jsx'
import {PageContentSkeleton} from '@/components/common/RouteShellSkeleton'

const PublicRoute = () => {
    return (
        <div className="min-h-screen flex flex-col bg-slate-50">
            <NavigationBar/>
            <main className="flex-1 pb-8">
                <Suspense fallback={<PageContentSkeleton/>}>
                    <Outlet/>
                </Suspense>
            </main>
            <Footer/>
        </div>
    )
}


export default PublicRoute