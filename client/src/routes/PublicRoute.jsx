import {Outlet} from 'react-router-dom'

import Footer from '@/common/Footer.jsx'
import NavigationBar from '@/common/NavigationBar.jsx'

const PublicRoute = () => {
    return (
        <div className="min-h-screen flex flex-col bg-slate-50">
            <NavigationBar/>
            <main className="flex-1 pb-8">
                <Outlet/>
            </main>
            <Footer/>
        </div>
    )
}


export default PublicRoute