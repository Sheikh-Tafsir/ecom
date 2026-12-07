import {useState} from "react";
import {Link} from "react-router-dom";
import {Menu, X, ChevronDown, ShoppingCart, Heart, KeyRound, User as UserIcon, LogOut} from "lucide-react";

import {Button} from "@/components/ui/button.jsx";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.jsx";
import {hasPermission, isAdmin} from "@/utils/AuthUtils";
import {APP_NAME} from "@/utils/Utils";
import {useUserStore} from "@/store/useUserStore.js";
import {useCartStore} from "@/store/useCartStore.js";
import {PERMISSION} from "@/constants/auth.constants";

const PROFILE_MENU = [
    {name: "Profile", href: "/profile", icon: UserIcon},
    {name: "Wishlist", href: "/wishlist", icon: Heart},
    {name: "Change Password", href: "/profile/change-password", icon: KeyRound},
];

export default function Navbar() {
    const {user, logout} = useUserStore();
    const cartCount = useCartStore((state) => state.getCartCount());

    const isAuthenticated = !!user;
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

    const getMenuItems = () => {
        const isSuperAdmin = hasPermission(user, PERMISSION.SUPER_ADMIN_ACCESS);
        const userIsAdmin = isAdmin(user);

        return [
            {name: "Home", href: "/"},

            ...(!userIsAdmin ? [{name: "Blog", href: "/blogs"}] : []),

            // Products — direct link for shoppers/admins; dropdown for super admin with management shortcuts
            ...(isSuperAdmin
                ? [
                    {
                        name: "Products",
                        href: "/products",
                        submenu: [
                            {name: "Product List", href: "/products"},
                            {name: "Add Product", href: "/products/create"},
                            {name: "Categories", href: "/categories"},
                            {name: "Sales", href: "/sales"},
                        ],
                    },
                ]
                : [{name: "Products", href: "/products"}]),

            // Operations — Orders + Stock grouped for admins; Orders standalone for shoppers/delivery
            ...(userIsAdmin
                ? [
                    {
                        name: "Operations",
                        submenu: [
                            {name: "Orders", href: "/orders"},
                            {name: "Stock List", href: "/stocks"},
                            {name: "Stock Items", href: "/stocks/items"},
                            ...(isSuperAdmin ? [{name: "Add Stock", href: "/stocks/create"}] : []),
                            ...(!isSuperAdmin ? [{name: "Categories", href: "/categories"}] : []),
                        ],
                    },
                ]
                : isAuthenticated
                    ? [{name: "Orders", href: "/orders"}]
                    : []),

            // Admin — Users + Roles for super admin; Users standalone for admin
            ...(isSuperAdmin
                ? [
                    {
                        name: "Admin",
                        submenu: [
                            {name: "Users", href: "/users"},
                            {name: "Roles", href: "/roles"},
                        ],
                    },
                ]
                : userIsAdmin
                    ? [{name: "Users", href: "/users"}]
                    : []),

            // CMS — accessible to both Admin and Super Admin (matching backend permissions)
            ...(userIsAdmin
                ? [
                    {
                        name: "CMS",
                        submenu: [
                            {name: "Blogs", href: "/blogs"},
                            {name: "Banners", href: "/banners"},
                            {name: "FAQ", href: "/faqs"},
                        ],
                    },
                ]
                : []),

            ...(isAuthenticated ? [{name: "Chats", href: "/chats"}] : []),
        ];
    };

    const finalMenuItems = getMenuItems();
    const userInitial = (user?.name || user?.email || "U").slice(0, 1).toUpperCase();

    return (
        <nav className="w-full sticky top-0 z-50 bg-white/95 backdrop-blur-sm border-b border-slate-200">
            <div className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10">
                <div className="flex justify-between h-16">
                    <div className="flex w-full justify-between items-center">
                        <div className="flex-shrink-0 flex items-center">
                            <Link
                                to="/"
                                className="flex items-center gap-2.5"
                            >
                                <img
                                    src="/navbar/icon3.png"
                                    className="h-9 w-9 object-contain"
                                    alt="logo"
                                />
                                <p className="text-lg font-semibold text-slate-900 tracking-tight">
                                    {APP_NAME}
                                </p>
                            </Link>
                        </div>

                        <div className="hidden lg:ml-6 lg:flex lg:space-x-1 xl:space-x-2 h-full items-center">
                            {finalMenuItems.map((item) =>
                                item.submenu ? (
                                    <DropdownMenu key={item.name}>
                                        <DropdownMenuTrigger asChild>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                className="flex items-center gap-1.5 px-3 py-2 h-auto rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                                            >
                                                {item.name}
                                                <ChevronDown className="h-3.5 w-3.5"/>
                                            </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="start" className="min-w-[190px] rounded-lg p-1.5 shadow-md border-slate-200">
                                            {item.submenu.map((subItem) => (
                                                <DropdownMenuItem key={subItem.name} asChild className="rounded-md cursor-pointer py-2">
                                                    <Link
                                                        to={subItem.href}
                                                        className="w-full text-sm font-normal text-slate-700 hover:text-slate-900"
                                                    >
                                                        {subItem.name}
                                                    </Link>
                                                </DropdownMenuItem>
                                            ))}
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                ) : (
                                    <Link
                                        key={item.name}
                                        to={item.href}
                                        className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                                    >
                                        {item.name}
                                    </Link>
                                )
                            )}

                            <div className="h-5 w-px bg-slate-200 mx-2"/>

                            {isAuthenticated && (
                                <Link
                                    to="/wishlist"
                                    aria-label="Wishlist"
                                    className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-red-500 transition-colors"
                                >
                                    <Heart className="h-5 w-5"/>
                                </Link>
                            )}

                            <Link
                                to="/cart"
                                aria-label="Shopping Cart"
                                className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                            >
                                <ShoppingCart className="h-5 w-5"/>
                                {cartCount > 0 && (
                                    <span className="absolute top-0.5 right-0.5 bg-blue-600 text-white text-[10px] font-semibold h-4 w-4 flex items-center justify-center rounded-full">
                                        {cartCount}
                                    </span>
                                )}
                            </Link>

                            <div className="flex items-center ml-2">
                                {isAuthenticated ? (
                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                className="flex items-center gap-2 pl-2 pr-2.5 py-1.5 h-auto rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors"
                                            >
                                                <div className="w-6 h-6 rounded-full bg-slate-800 flex items-center justify-center text-xs font-medium text-white">
                                                    {userInitial}
                                                </div>
                                                <p className="text-sm font-medium text-slate-700">
                                                    {user?.name?.split(" ")[0] || "Account"}
                                                </p>
                                                <ChevronDown className="h-3.5 w-3.5 text-slate-400"/>
                                            </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="end" className="w-52 rounded-lg p-1.5 shadow-md border-slate-200">
                                            {PROFILE_MENU.map((menu) => {
                                                const Icon = menu.icon;
                                                return (
                                                    <DropdownMenuItem asChild className="rounded-md cursor-pointer py-2" key={menu.href}>
                                                        <Link to={menu.href} className="text-sm font-normal text-slate-700 flex items-center gap-2">
                                                            <Icon className="h-4 w-4 text-slate-400"/>
                                                            {menu.name}
                                                        </Link>
                                                    </DropdownMenuItem>
                                                );
                                            })}
                                            <div className="my-1 border-t border-slate-100"/>
                                            <DropdownMenuItem
                                                onSelect={logout}
                                                className="rounded-md cursor-pointer py-2 text-red-600 focus:text-red-600 focus:bg-red-50 flex items-center gap-2 font-medium"
                                            >
                                                <LogOut className="h-4 w-4"/>
                                                Logout
                                            </DropdownMenuItem>
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                ) : (
                                    <Link
                                        to="/auth/login"
                                        className="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
                                    >
                                        Login
                                    </Link>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="-mr-2 flex items-center lg:hidden">
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={isMobileMenuOpen ? "Close menu" : "Open menu"}
                            className="rounded-xl text-slate-600 hover:bg-slate-50"
                            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                        >
                            {isMobileMenuOpen ? <X className="h-6 w-6"/> : <Menu className="h-6 w-6"/>}
                        </Button>
                    </div>
                </div>
            </div>

            {/* Mobile menu */}
            {isMobileMenuOpen && (
                <div className="lg:hidden bg-white border-t border-slate-200 max-h-[80vh] overflow-y-auto">
                    <div className="space-y-1 p-4">
                    {finalMenuItems.map((item, index) => (
                        <div key={index}>
                            {item.submenu ? (
                                <div className="py-2">
                                    <p className="px-3 text-xs font-medium text-slate-400 mb-1">
                                        {item.name}
                                    </p>
                                    <div className="space-y-1">
                                        {item.submenu.map((sub) => (
                                            <Link
                                                key={sub.name}
                                                to={sub.href}
                                                className="block px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
                                                onClick={() => setIsMobileMenuOpen(false)}
                                            >
                                                {sub.name}
                                            </Link>
                                        ))}
                                    </div>
                                </div>
                            ) : (
                                <Link
                                    to={item.href}
                                    className="block px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
                                    onClick={() => setIsMobileMenuOpen(false)}
                                >
                                    {item.name}
                                </Link>
                            )}
                        </div>
                    ))}

                    <div className="pt-4 border-t border-slate-200 mt-4 space-y-2.5">
                        <Link
                            to="/cart"
                            className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-700"
                            onClick={() => setIsMobileMenuOpen(false)}
                        >
                            <div className="flex items-center gap-3">
                                <ShoppingCart className="h-4 w-4"/>
                                <span className="text-sm font-medium">My Cart</span>
                            </div>
                            {cartCount > 0 && (
                                <span className="bg-blue-600 text-white text-xs font-medium px-2 py-0.5 rounded-full">
                                    {cartCount}
                                </span>
                            )}
                        </Link>

                        {isAuthenticated ? (
                            <div className="space-y-2">
                                <Link
                                    to="/wishlist"
                                    className="block w-full text-center py-2.5 rounded-lg border border-slate-200 text-sm font-medium text-slate-700"
                                    onClick={() => setIsMobileMenuOpen(false)}
                                >
                                    My Wishlist
                                </Link>
                                <Link
                                    to="/profile"
                                    className="block w-full text-center py-2.5 rounded-lg border border-slate-200 text-sm font-medium text-slate-700"
                                    onClick={() => setIsMobileMenuOpen(false)}
                                >
                                    My Profile
                                </Link>
                                <Link
                                    to="/profile/change-password"
                                    className="block w-full text-center py-2.5 rounded-lg border border-slate-200 text-sm font-medium text-slate-700"
                                    onClick={() => setIsMobileMenuOpen(false)}
                                >
                                    Change Password
                                </Link>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    className="w-full h-auto py-2.5 rounded-lg text-red-600 font-medium hover:bg-red-50 hover:text-red-700"
                                    onClick={() => {
                                        logout();
                                        setIsMobileMenuOpen(false);
                                    }}
                                >
                                    Logout
                                </Button>
                            </div>
                        ) : (
                            <Link
                                to="/auth/login"
                                className="block w-full text-center py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
                                onClick={() => setIsMobileMenuOpen(false)}
                            >
                                Login
                            </Link>
                        )}
                    </div>
                </div>
                </div>
            )}
        </nav>
    );
}
