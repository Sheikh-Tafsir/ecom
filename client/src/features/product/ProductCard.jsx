import React, {useState} from "react"
import {Link, useNavigate} from "react-router-dom"

import {Star, ShoppingCart, Trash2, Heart} from "lucide-react"
import {Card, CardContent, CardFooter} from "@/components/ui/card"
import {Button} from "@/components/ui/button"
import StatusBadge from "@/components/common/StatusBadge"
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {useCartStore} from "@/store/useCartStore"
import {PERMISSION} from "@/constants/auth.constants";
import {PRODUCT_STATUS} from "@/constants/product.constants";
import {TOAST_TYPE} from "@/constants/app.constants";
import {hasPermission} from "@/utils/AuthUtils";
import {toastify} from "@/common/toastify.js"
import {useUserStore} from "@/store/useUserStore"
import {text, num, img, alt, price} from "@/utils/DisplayUtils";
import {useWishlistToggle} from "@/features/wishlist/hooks/useWishlist";
import {useDeleteProduct} from "./hooks/useProducts";

import {cn} from "@/lib/utils"
import ImageWithSkeleton from "@/components/common/ImageWithSkeleton"

const ProductCard = ({product}) => {
    const {user} = useUserStore();
    const {cart, addToCart} = useCartStore();
    const navigate = useNavigate();
    const {isWishlisted, toggleWishlist} = useWishlistToggle();
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

    const deleteMutation = useDeleteProduct({
        onSuccess: () => setIsDeleteDialogOpen(false),
    });

    const isPurchasable =
        Boolean(product) &&
        product.quantity > 0 &&
        (!product.status || product.status === PRODUCT_STATUS.AVAILABLE);
    const inCartQty = cart.find((item) => item.productId === product?.id)?.quantity || 0;
    const canAddMore = isPurchasable && inCartQty < product.quantity;

    const handleAddToCart = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!canAddMore) {
            toastify(TOAST_TYPE.ERROR, isPurchasable ? "Stock limit reached in cart" : "Product is not available for purchase");
            return;
        }
        const response = addToCart(product, 1);
        toastify(TOAST_TYPE.SUCCESS, response ? "Added to cart" : "Item increased")
    }

    const handleToggleWishlist = (e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleWishlist(product.id);
    }

    const openDeleteDialog = (e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDeleteDialogOpen(true);
    }

    const navigateToEdit = (e) => {
        e.preventDefault();
        e.stopPropagation();
        navigate(`/products/${product.id}/edit`)
    }

    if (!product) return null;

    const wishlisted = isWishlisted(product.id);

    return (
        <>
        <Link to={`/products/${product.id}`} className="group h-full">
            <Card
                className="h-full bg-white border border-slate-200 rounded-xl shadow-sm hover:border-slate-300 overflow-hidden transition-colors cursor-pointer flex flex-col">
                <div className="relative aspect-[4/3] overflow-hidden bg-slate-50 border-b border-slate-100">
                    <ImageWithSkeleton
                        src={img(product.image)}
                        alt={alt(product.name)}
                        width={480}
                        containerClassName="w-full h-full bg-slate-50"
                        className="w-full h-full object-cover"
                        loading="lazy"
                    />

                    <div
                        className="absolute top-3 right-3 flex flex-col gap-1.5 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity">
                        {isPurchasable ? (
                            <Button
                                type="button"
                                variant="outline"
                                size="icon-sm"
                                aria-label="Add to cart"
                                disabled={!canAddMore}
                                onClick={handleAddToCart}
                                className="bg-white border-slate-200 shadow-sm text-slate-700 hover:bg-blue-600 hover:text-white hover:border-blue-600"
                            >
                                <ShoppingCart className="h-4 w-4"/>
                            </Button>
                        ) : (
                            <div
                                className="w-9 h-9 rounded-lg bg-slate-800/80 flex items-center justify-center text-white">
                                <ShoppingCart className="h-4 w-4 opacity-60"/>
                            </div>
                        )}
                        <Button
                            type="button"
                            variant="outline"
                            size="icon-sm"
                            aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
                            onClick={handleToggleWishlist}
                            className={cn(
                                "bg-white border-slate-200 shadow-sm",
                                wishlisted ? "text-red-500 hover:text-red-600 hover:bg-red-50" : "text-slate-500 hover:text-red-500 hover:bg-slate-50"
                            )}>
                            <Heart className={cn("h-4 w-4", wishlisted && "fill-current")}/>
                        </Button>
                    </div>

                    {!isPurchasable && (
                        <div
                            className="absolute inset-0 bg-slate-900/40 flex items-center justify-center">
                            <span
                                className="px-3 py-1 rounded-md bg-white text-red-700 text-xs font-medium shadow-sm">
                                {product.status && product.status !== PRODUCT_STATUS.AVAILABLE ? product.status : "Out of Stock"}
                            </span>
                        </div>
                    )}
                </div>

                <CardContent className="p-4 flex-1 flex flex-col">
                    <div className="flex items-center gap-2 mb-2 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                            <Star className="h-3.5 w-3.5 text-amber-400 fill-current"/>
                            {num(product?.rating)}
                        </span>
                        <span className="text-slate-300">|</span>
                        <span>
                            {num(product.quantity)} in stock
                        </span>
                    </div>

                    <h3 className="font-medium text-slate-900 text-base mb-3 line-clamp-2 leading-snug">
                        {text(product.name, "Unnamed Product")}
                    </h3>

                    <div className="flex items-center justify-between gap-2 mt-auto">
                        <span className="text-lg font-semibold text-slate-900">{price(product.price)}</span>

                        <div className="flex flex-wrap justify-end gap-1 max-w-[50%] min-w-0">
                            {product.categories?.slice(0, 1).map((category) => (
                                <StatusBadge key={category} variant="slate" className="font-normal truncate max-w-full">
                                    {category}
                                </StatusBadge>
                            ))}
                        </div>
                    </div>
                </CardContent>

                <CardFooter className="px-4 pb-4 pt-0">
                    {hasPermission(user, PERMISSION.SUPER_ADMIN_ACCESS) ? (
                        <div className="flex gap-2 w-full">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="flex-1 text-xs border-slate-200 hover:bg-slate-50"
                                onClick={navigateToEdit}
                            >
                                Edit
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                size="icon-sm"
                                aria-label="Delete product"
                                className="border-slate-200 text-red-600 hover:bg-red-50"
                                onClick={openDeleteDialog}
                            >
                                <Trash2 className="h-4 w-4"/>
                            </Button>
                        </div>
                    ) : (
                        <Button
                            type="button"
                            size="sm"
                            onClick={handleAddToCart}
                            disabled={!canAddMore}
                            className="w-full"
                        >
                            <ShoppingCart className="h-4 w-4 mr-2"/>
                            {!isPurchasable
                                ? (product.status && product.status !== PRODUCT_STATUS.AVAILABLE ? product.status : "Out of Stock")
                                : canAddMore
                                    ? "Add to Cart"
                                    : "Max in Cart"}
                        </Button>
                    )}
                </CardFooter>
            </Card>
        </Link>

        <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Delete Product</AlertDialogTitle>
                    <AlertDialogDescription>
                        Are you sure you want to discontinue and hide &ldquo;{product.name}&rdquo; from customers?
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                        className="bg-red-600 hover:bg-red-700"
                        onClick={() => deleteMutation.mutate(product.id)}
                    >
                        Delete
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
        </>
    )
}

export default React.memo(ProductCard);
