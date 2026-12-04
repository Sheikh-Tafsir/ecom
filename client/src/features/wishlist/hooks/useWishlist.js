import {useCallback} from "react";
import {useLocation, useNavigate} from "react-router-dom";
import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";
import {AuthenticatedAxios} from "@/services/http/Axios";
import {useUserStore} from "@/store/useUserStore";
import {queryKeys} from "@/services/reactQuery/queryKeys";
import {toastify} from "@/common/toastify.js";
import {TOAST_TYPE} from "@/constants/app.constants";

const fetchWishlistIds = async () => {
    const response = await AuthenticatedAxios.get("/wishlists/ids");
    return response.data?.data || [];
};

const fetchWishlistItems = async () => {
    const response = await AuthenticatedAxios.get("/wishlists");
    return response.data?.data || [];
};

const toggleWishlistApi = async (productId) => {
    const response = await AuthenticatedAxios.post(`/wishlists/${productId}/toggle`);
    return response.data?.data;
};

export const useWishlistIds = () => {
    const user = useUserStore((state) => state.user);

    return useQuery({
        queryKey: queryKeys.wishlists.ids,
        queryFn: fetchWishlistIds,
        enabled: !!user?.id,
    });
};

export const useWishlistItems = () => {
    const user = useUserStore((state) => state.user);

    return useQuery({
        queryKey: queryKeys.wishlists.all,
        queryFn: fetchWishlistItems,
        enabled: !!user?.id,
    });
};

export const useWishlistToggle = () => {
    const user = useUserStore((state) => state.user);
    const navigate = useNavigate();
    const location = useLocation();
    const queryClient = useQueryClient();
    const {data: wishlistIds = []} = useWishlistIds();

    const toggleMutation = useMutation({
        mutationFn: toggleWishlistApi,
        onMutate: async (productId) => {
            await queryClient.cancelQueries({queryKey: queryKeys.wishlists.ids});
            const previousIds = queryClient.getQueryData(queryKeys.wishlists.ids) || [];
            const exists = previousIds.includes(productId);
            const updatedIds = exists
                ? previousIds.filter((id) => id !== productId)
                : [...previousIds, productId];
            queryClient.setQueryData(queryKeys.wishlists.ids, updatedIds);
            return {previousIds};
        },
        onSuccess: (result) => {
            toastify(
                TOAST_TYPE.SUCCESS,
                result?.wishlisted ? "Saved to wishlist" : "Removed from wishlist"
            );
            queryClient.invalidateQueries({queryKey: queryKeys.wishlists.all});
            queryClient.invalidateQueries({queryKey: queryKeys.wishlists.ids});
        },
        onError: (err, _productId, context) => {
            if (context?.previousIds) {
                queryClient.setQueryData(queryKeys.wishlists.ids, context.previousIds);
            }
            const msg = err?.response?.data?.message || "Failed to update wishlist";
            toastify(TOAST_TYPE.ERROR, msg);
        },
    });

    const isWishlisted = useCallback(
        (productId) => wishlistIds.includes(productId),
        [wishlistIds]
    );

    const toggleWishlist = useCallback(
        (productId) => {
            if (!user?.id) {
                toastify(TOAST_TYPE.INFO, "Please login to save items to your wishlist");
                navigate("/auth/login", {state: {from: location}});
                return;
            }
            toggleMutation.mutate(productId);
        },
        [user?.id, navigate, location, toggleMutation]
    );

    return {
        wishlistIds,
        isWishlisted,
        toggleWishlist,
        isToggling: toggleMutation.isPending,
    };
};
