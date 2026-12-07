import {Headset, Loader2} from 'lucide-react';
import {useLocation, useNavigate} from 'react-router-dom';

import {Button} from '@/components/ui/button';
import {TOAST_TYPE} from '@/constants/app.constants';
import {PERMISSION} from '@/constants/auth.constants';
import {toastify} from '@/common/toastify.js';
import {cn} from '@/lib/utils';
import {useUserStore} from '@/store/useUserStore';
import {hasPermission, isAdmin} from '@/utils/AuthUtils';
import {useOpenSupportChat} from '@/features/chats/hooks/useSupportQueue';

/**
 * Floating storefront support launcher ("Aspire Care").
 * Shown to shoppers and guests outside chat/payment routes; hidden for Admin and Delivery roles.
 */
const SupportLauncher = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const user = useUserStore((state) => state.user);
    const openSupportMutation = useOpenSupportChat();

    const userIsStaff =
        isAdmin(user) ||
        hasPermission(user, PERMISSION.DELIVERY_MAN_ACCESS);

    const isHiddenRoute =
        location.pathname === '/chats' ||
        location.pathname.startsWith('/chats/') ||
        location.pathname.startsWith('/payment');

    if (userIsStaff || isHiddenRoute) {
        return null;
    }

    // Offset neatly above the AI Chatbot launcher on the /products catalog page
    const isProductsCatalogPage = location.pathname === '/products';

    const handleClick = () => {
        if (openSupportMutation.isPending) return;

        if (!user?.id) {
            toastify(TOAST_TYPE.INFO, 'Please sign in to chat with Aspire Care');
            navigate('/auth/login', {state: {from: location}});
            return;
        }

        openSupportMutation.mutate({});
    };

    return (
        <div
            className={cn(
                'fixed right-6',
                isProductsCatalogPage ? 'bottom-[4.75rem] z-30' : 'bottom-6 z-40'
            )}
        >
            <Button
                type="button"
                onClick={handleClick}
                disabled={openSupportMutation.isPending}
                aria-label="Open Aspire Care Support"
                className="h-10 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-md font-medium gap-2 transition-colors"
            >
                {openSupportMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin"/>
                ) : (
                    <Headset className="h-4 w-4"/>
                )}
                <span>{openSupportMutation.isPending ? 'Opening...' : 'Aspire Care'}</span>
            </Button>
        </div>
    );
};

export default SupportLauncher;
