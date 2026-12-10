import {Routes, Route, BrowserRouter, useLocation} from "react-router-dom";
import {useEffect, lazy, Suspense} from 'react';
import {useQueryClient} from "@tanstack/react-query";
import './App.css'
import {Bounce, ToastContainer} from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

import AuthRoute from "@/routes/AuthRoute";
import ProtectedRoute from "@/routes/ProtectedRoute";
import PublicRoute from "@/routes/PublicRoute";

import {connectSocket, disconnectSocket, isSocketOn} from '@/services/realtime/socket';
import {registerNotificationListeners} from '@/services/realtime/notificationSocket';
import {PERMISSION} from "@/constants/auth.constants";
import NotificationWrapper from "@/services/realtime/NotificationWrapper.jsx";
import ErrorBoundary from "@/common/ErrorBoundary";
import {tryTriggerChunkReload, waitMs} from "@/utils/chunkRetry";

const lazyWithRetry = (importer) =>
    lazy(async () => {
        try {
            return await importer();
        } catch {
            // Retry once in-memory to absorb transient Vite cold dep optimization or flaky network fetches
            await waitMs(250);
            try {
                return await importer();
            } catch (error) {
                if (tryTriggerChunkReload()) {
                    return new Promise(() => {});
                }
                throw error;
            }
        }
    });

const Homepage = lazyWithRetry(() => import('@/features/homepage/Homepage'));
const NotFound = lazyWithRetry(() => import('@/features/NotFound'));

const Login = lazyWithRetry(() => import("@/features/auth/Login.jsx"));
const Signup = lazyWithRetry(() => import("@/features/auth/Signup.jsx"));
const ForgetPassword = lazyWithRetry(() => import("@/features/auth/ForgetPassword"));
const ForgetPasswordVerify = lazyWithRetry(() => import("@/features/auth/ForgetPasswordVerify"));
const SignupVerify = lazyWithRetry(() => import("@/features/auth/SignupVerify"));

const Profile = lazyWithRetry(() => import('@/features/profile/Profile.jsx'));
const ChangePassword = lazyWithRetry(() => import("@/features/profile/ChangePassword"));

const Users = lazyWithRetry(() => import("@/features/users/Users.jsx"));
const UserEdit = lazyWithRetry(() => import("@/features/users/UserEdit.jsx"));
const Roles = lazyWithRetry(() => import("@/features/roles/Roles.jsx"));
const RoleSave = lazyWithRetry(() => import("@/features/roles/RoleSave.jsx"));

const Products = lazyWithRetry(() => import("@/features/product/Products.jsx"));
const ProductDetails = lazyWithRetry(() => import("@/features/product/ProductDetails.jsx"));
const ProductSave = lazyWithRetry(() => import("@/features/product/ProductSave"));
const Stocks = lazyWithRetry(() => import("@/features/stock/Stocks.jsx"));
const StockCreate = lazyWithRetry(() => import("@/features/stock/StockCreate.jsx"));
const StockItems = lazyWithRetry(() => import("@/features/stock/StockItems.jsx"));
const StockDetails = lazyWithRetry(() => import("@/features/stock/StockDetails.jsx"));
const Sales = lazyWithRetry(() => import("@/features/sale/Sales"));

const Cart = lazyWithRetry(() => import("@/features/order/Cart"));
const Orders = lazyWithRetry(() => import("@/features/order/Orders"));
const OrderDetails = lazyWithRetry(() => import("@/features/order/OrderDetails"));
const OrderCreate = lazyWithRetry(() => import("@/features/order/OrderCreate"));

const Chat = lazyWithRetry(() => import("@/features/chats/Chats.jsx"));
const PaymentSuccess = lazyWithRetry(() => import("@/features/payment/PaymentSuccess"));
const PaymentFail = lazyWithRetry(() => import("@/features/payment/PaymentFail"));

const Blogs = lazyWithRetry(() => import("@/features/blogs/Blogs"));
const BlogDetails = lazyWithRetry(() => import("@/features/blogs/BlogDetails"));
const AboutUs = lazyWithRetry(() => import("@/features/staticPages/AboutUs"));
const PrivacyPolicy = lazyWithRetry(() => import("@/features/staticPages/PrivacyPolicy"));
const TermsOfService = lazyWithRetry(() => import("@/features/staticPages/TermsOfService"));
const BannerManager = lazyWithRetry(() => import("@/features/banner/BannerManager"));
const FaqManager = lazyWithRetry(() => import("@/features/faq/FaqManager"));
const Wishlist = lazyWithRetry(() => import("@/features/wishlist/Wishlist"));
const CategoryManager = lazyWithRetry(() => import("@/features/category/CategoryManager"));

import {useUserStore} from "@/store/useUserStore";
import {queryKeys} from "@/services/reactQuery/queryKeys";
import {AppBootstrapSkeleton} from "@/components/common/RouteShellSkeleton";

const App = () => {

    return (
        <>
            <BrowserRouter future={{v7_relativeSplatPath: true, v7_startTransition: true}}>
                <InnerApp/>
                <NotificationWrapper/>
            </BrowserRouter>
        </>
    )
}

const InnerApp = () => {
    const queryClient = useQueryClient();
    const initUser = useUserStore((state) => state.init);
    const user = useUserStore((state) => state.user);
    const isLoading = useUserStore((state) => state.isLoading);
    const setSocket = useUserStore((state) => state.setSocket);
    const socket = useUserStore((state) => state.socket);
    const location = useLocation();

    useEffect(() => {
        initUser();
    }, [initUser]);

    useEffect(() => {
        if (!isSocketOn() || isLoading) {
            disconnectSocket();
            setSocket(null);
            return;
        }

        if (user?.email) {
            connectSocket().then(socket => {
                setSocket(socket);
            });
        } else {
            disconnectSocket();
            setSocket(null);
        }

        return () => {
            disconnectSocket();
            setSocket(null);
        };
    }, [user?.id, user?.email, setSocket, isLoading]);

    useEffect(() => {
        if (!socket) return;
        return registerNotificationListeners(socket, () => {
            queryClient.invalidateQueries({queryKey: queryKeys.notifications.all});
        });
    }, [socket, queryClient]);

    if (isLoading) {
        return <AppBootstrapSkeleton/>;
    }

    return (
        <ErrorBoundary resetKey={`${location.pathname}${location.search}`}>
            <Suspense fallback={<AppBootstrapSkeleton/>}>
                <Routes>
                    <Route element={<PublicRoute/>}>
                        <Route path="/" element={<Homepage/>}/>
                        <Route path="/about" element={<AboutUs/>}/>
                        <Route path="/privacy" element={<PrivacyPolicy/>}/>
                        <Route path="/terms" element={<TermsOfService/>}/>

                        <Route path="/blogs" element={<Blogs/>}/>
                        <Route path="/blogs/:title" element={<BlogDetails/>}/>

                        <Route path="/products" element={<Products/>}/>
                        <Route path="/products/:id" element={<ProductDetails/>}/>

                        <Route path="/cart" element={<Cart/>}/>
                    </Route>

                    <Route element={<AuthRoute/>}>
                        <Route path="/auth/signup" element={<Signup/>}/>
                        <Route path="/auth/signup/verify" element={<SignupVerify/>}/>
                        <Route path="/auth/login" element={<Login/>}/>
                        <Route path="/auth/forget-password" element={<ForgetPassword/>}/>
                        <Route path="/auth/forget-password/verify" element={<ForgetPasswordVerify/>}/>
                    </Route>

                    <Route element={<ProtectedRoute/>}>
                        <Route path='/profile' element={<Profile/>}/>
                        <Route path='/profile/edit' element={<Profile/>}/>
                        <Route path='/profile/change-password' element={<ChangePassword/>}/>
                        <Route path='/wishlist' element={<Wishlist/>}/>

                        <Route path="/orders" element={<Orders/>}/>
                        <Route path="/orders/:id" element={<OrderDetails/>}/>
                        <Route path="/orders/create" element={<OrderCreate/>}/>

                        <Route path="/chats" element={<Chat/>}/>
                        <Route path="/chats/:id" element={<Chat/>}/>

                        <Route path="/payment/success" element={<PaymentSuccess/>}/>
                        <Route path="/payment/fail" element={<PaymentFail/>}/>
                        {/* Alias routes matching backend redirect URLs (application.yml frontend-success-url / frontend-fail-url) */}
                        <Route path="/payment-success" element={<PaymentSuccess/>}/>
                        <Route path="/payment-failed" element={<PaymentFail/>}/>
                    </Route>

                    <Route element={<ProtectedRoute
                        allowedPermissions={[PERMISSION.ADMIN_ACCESS, PERMISSION.SUPER_ADMIN_ACCESS]}/>}>
                        <Route path='/users' element={<Users/>}/>
                        <Route path='/users/:id' element={<UserEdit/>}/>

                        <Route path="/stocks" element={<Stocks/>}/>
                        <Route path="/stocks/items" element={<StockItems/>}/>
                        <Route path="/stocks/:id" element={<StockDetails/>}/>
                        <Route path="/categories" element={<CategoryManager/>}/>
                        <Route path="/banners" element={<BannerManager/>}/>
                        <Route path="/faqs" element={<FaqManager/>}/>
                    </Route>

                    <Route element={<ProtectedRoute allowedPermissions={[PERMISSION.SUPER_ADMIN_ACCESS]}/>}>
                        <Route path='/users/:id/edit' element={<UserEdit/>}/>

                        <Route path='/roles' element={<Roles/>}/>
                        <Route path='/roles/create' element={<RoleSave/>}/>
                        <Route path='/roles/:id/edit' element={<RoleSave/>}/>

                        <Route path="/products/create" element={<ProductSave/>}/>
                        <Route path="/products/:id/edit" element={<ProductSave/>}/>

                        <Route path="/stocks/create" element={<StockCreate/>}/>

                        <Route path="/sales" element={<Sales/>}/>
                    </Route>

                    <Route path="/not-found" element={<NotFound/>}/>
                    <Route path="*" element={<NotFound/>}/>
                </Routes>
            </Suspense>

            <ToastContainer
                position="bottom-right"
                autoClose={5000}
                hideProgressBar={false}
                newestOnTop={false}
                closeOnClick={false}
                rtl={false}
                pauseOnFocusLoss
                draggable
                pauseOnHover
                theme="light"
                transition={Bounce}
            />

        </ErrorBoundary>
    );
};

export default App