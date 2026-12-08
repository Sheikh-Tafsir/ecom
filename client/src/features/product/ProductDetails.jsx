import {useEffect, useState} from "react"
import {useParams, Link, useLocation} from "react-router-dom"

import {Star, ShoppingCart, Minus, Plus, Heart} from "lucide-react"
import {Button} from "@/components/ui/button"
import StatusBadge from "@/components/common/StatusBadge"
import {Separator} from "@/components/ui/separator"
import {
    Carousel,
    CarouselContent,
    CarouselItem,
    CarouselNext,
    CarouselPrevious,
} from "@/components/ui/carousel"
import {useCartStore} from '@/store/useCartStore'
import {Skeleton} from "@/components/ui/skeleton"
import {EmptyState} from "@/components/common/EmptyState"
import ImageWithSkeleton from "@/components/common/ImageWithSkeleton"
import ReviewCard from "./ReviewCard"
import {TOAST_TYPE} from "@/constants/app.constants";
import {PRODUCT_STATUS} from "@/constants/product.constants";
import {toastify} from "@/common/toastify.js"
import {useUserStore} from "@/store/useUserStore"
import ReviewSave from "./ReviewSave";
import {BackButton} from "@/components/common/BackButton";
import SEO from "@/common/SEO";
import {num, img, alt, price} from "@/utils/DisplayUtils";
import {useWishlistToggle} from "@/features/wishlist/hooks/useWishlist";
import {useProductDetail} from "./hooks/useProducts";
import {useProductReviewsList} from "./hooks/useProductReviews";
import {cn} from "@/lib/utils";

const PRODUCT_STATUS_VARIANT = {
    [PRODUCT_STATUS.AVAILABLE]: "emerald",
    [PRODUCT_STATUS.COMING_SOON]: "amber",
    [PRODUCT_STATUS.STOCK_OUT]: "red",
    [PRODUCT_STATUS.DISCONTINUED]: "slateDark",
};

export default function ProductDetails() {
    const {id} = useParams()
    const location = useLocation()
    const {cart, addToCart} = useCartStore();
    const {user} = useUserStore();
    const {isWishlisted, toggleWishlist} = useWishlistToggle();

    const [quantity, setQuantity] = useState(1);
    const [reviewsPage, setReviewsPage] = useState(0);

    useEffect(() => {
        setReviewsPage(0);
    }, [id]);

    const {
        data: product,
        isPending: isProductPending,
        isFetching: isProductFetching,
        isError: isProductError,
        error: productError,
    } = useProductDetail(id);

    const {
        data: reviewsData,
        isPending: isReviewsPending,
        isFetching: isReviewsFetching,
        isError: isReviewsError,
        error: reviewsError,
    } = useProductReviewsList(id, reviewsPage);

    const reviews = reviewsData?.content ?? [];
    const reviewsTotalPages = reviewsData?.totalPages ?? 0;
    const wishlisted = product?.id ? isWishlisted(product.id) : false;

    const isPurchasable =
        Boolean(product) &&
        product.quantity > 0 &&
        (!product.status || product.status === PRODUCT_STATUS.AVAILABLE);

    const itemInCart = product?.id ? cart.find(item => item.productId == product.id) : null;
    const inCartQuantity = itemInCart ? itemInCart.quantity : 0;
    const maxAvailable = isPurchasable && product?.quantity ? (product.quantity - inCartQuantity) : 0;

    const handleAddToCart = () => {
        if (!isPurchasable || maxAvailable <= 0) return;
        addToCart(product, quantity);
        setQuantity(1);
        toastify(TOAST_TYPE.SUCCESS, "Product added")
    }

    const incrementQuantity = () => {
        if (quantity < maxAvailable) {
            setQuantity(quantity + 1)
        }
    }

    const decrementQuantity = () => {
        if (quantity > 1) {
            setQuantity(quantity - 1)
        }
    }

    useEffect(() => {
        if (!isProductError) return;

        toastify(TOAST_TYPE.ERROR, "Failed to show product");
    }, [isProductError, productError]);

    useEffect(() => {
        if (!isReviewsError) return;

        toastify(TOAST_TYPE.ERROR, "Failed to show reviews");
    }, [isReviewsError, reviewsError]);

    if (isProductPending && !product) {
        return (
            <div className="bg-slate-50 min-h-screen">
                <div className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 pt-3 pb-8 md:pt-4 md:pb-10">
                    <BackButton url="/products"/>
                    <div className="grid md:grid-cols-2 gap-10 lg:gap-14 items-start mb-16 pt-3">
                        <div className="rounded-xl bg-white p-3 shadow-sm border border-slate-200">
                            <Skeleton className="aspect-[4/3] md:aspect-square w-full rounded-lg"/>
                        </div>
                        <div className="space-y-5">
                            <div className="flex gap-2">
                                <Skeleton className="h-6 w-20 rounded-md"/>
                                <Skeleton className="h-6 w-24 rounded-md"/>
                            </div>
                            <Skeleton className="h-9 w-3/4"/>
                            <Skeleton className="h-7 w-40"/>
                            <Skeleton className="h-8 w-28"/>
                            <div className="space-y-2.5 pt-2">
                                <Skeleton className="h-4 w-full"/>
                                <Skeleton className="h-4 w-full"/>
                                <Skeleton className="h-4 w-4/5"/>
                            </div>
                            <Skeleton className="h-12 w-full rounded-xl mt-6"/>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    if (!isProductPending && !product) {
        return (
            <div className="bg-slate-50 min-h-[60vh] px-4 sm:px-6 lg:px-10 pt-3 pb-12">
                <div className="w-full max-w-[1680px] mx-auto space-y-4">
                    <BackButton url="/products"/>
                    <div className="flex items-center justify-center py-8">
                        <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-8 text-center max-w-md w-full space-y-2">
                            <h1 className="text-xl font-semibold text-slate-900">Product Not Found</h1>
                            <p className="text-sm text-slate-500">The product you&apos;re looking for doesn&apos;t exist.</p>
                        </div>
                    </div>
                </div>
            </div>
        )
    }

    return (
        <div className="bg-slate-50 min-h-screen">
            <SEO
                title={product?.name ? `${product.name} | Aspire` : "Product Details | Aspire"}
                description={product?.description ? product.description.slice(0, 160) : "Discover this product with fast delivery and warranty at Aspire."}
                canonicalUrl={`/products/${id}`}
                ogImage={product?.images?.[0]?.image || product?.image}
                ogType="product"
                schema={product ? {
                    "@context": "https://schema.org/",
                    "@type": "Product",
                    "name": product.name,
                    "image": product.images?.length > 0 ? product.images.map(i => i.image) : (product.image ? [product.image] : []),
                    "description": product.description || `Buy ${product.name} at Aspire`,
                    "sku": `PROD-${product.id}`,
                    "offers": {
                        "@type": "Offer",
                        "url": typeof window !== 'undefined' ? window.location.href : '',
                        "priceCurrency": "BDT",
                        "price": product.price,
                        "availability": product.quantity > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
                        "itemCondition": "https://schema.org/NewCondition"
                    }
                } : null}
            />

            <div className={cn("w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 pt-3 pb-8 md:pt-4 md:pb-10 transition-opacity", isProductFetching && !isProductPending && "opacity-75")}>
                <BackButton url="/products"/>

                <div className="grid md:grid-cols-2 gap-10 lg:gap-14 items-start mb-16 pt-3">
                    {/* Left: Image Gallery */}
                    <div>
                        <div className="relative group overflow-hidden rounded-xl bg-white p-3 shadow-sm border border-slate-200">
                            <Carousel className="w-full">
                                <CarouselContent>
                                    {product?.images?.map((image, idx) => (
                                        <CarouselItem key={image.id}>
                                            <div className="aspect-[4/3] md:aspect-square flex items-center justify-center overflow-hidden rounded-lg bg-slate-50">
                                                <ImageWithSkeleton
                                                    src={img(image.image)}
                                                    alt={alt(product.name)}
                                                    width={960}
                                                    containerClassName="w-full h-full bg-slate-50"
                                                    className="object-cover w-full h-full"
                                                    loading={idx === 0 ? "eager" : "lazy"}
                                                />
                                            </div>
                                        </CarouselItem>
                                    ))}
                                </CarouselContent>
                                <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-2">
                                    <CarouselPrevious
                                        className="relative left-0 top-auto translate-x-0 translate-y-0 h-9 w-9 border-slate-200 bg-white hover:bg-slate-50"/>
                                    <CarouselNext
                                        className="relative right-0 top-auto translate-x-0 translate-y-0 h-9 w-9 border-slate-200 bg-white hover:bg-slate-50"/>
                                </div>
                            </Carousel>
                        </div>
                    </div>

                    {/* Right: Product Info */}
                    <div className="flex flex-col">
                        <div className="mb-6">
                            <div className="flex flex-wrap items-center gap-2 mb-4">
                                {product?.categories?.map((category) => (
                                    <StatusBadge key={category.id} variant="blueSoft">
                                        {category.name}
                                    </StatusBadge>
                                ))}
                                {product?.status && (
                                    <StatusBadge
                                        variant={PRODUCT_STATUS_VARIANT[product.status] || "slate"}
                                        className="ml-auto"
                                    >
                                        {product.status}
                                    </StatusBadge>
                                )}
                            </div>

                            <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 mb-3 tracking-tight leading-snug break-words">{product?.name}</h1>

                            <div className="flex items-center gap-3 mb-5">
                                <div className="flex items-center bg-amber-50 px-2.5 py-1 rounded-md border border-amber-200">
                                    <div className="flex items-center gap-0.5">
                                        {[...Array(5)].map((_, i) => (
                                            <Star
                                                key={i}
                                                className={cn(
                                                    "h-3.5 w-3.5",
                                                    i < Math.floor(product?.rating) ? "text-amber-400 fill-current" : "text-slate-200"
                                                )}
                                            />
                                        ))}
                                    </div>
                                    <span className="text-amber-800 font-medium text-xs ml-1.5">
                                        {num(product?.rating)}
                                    </span>
                                </div>
                                <span className="text-slate-500 text-sm">
                                    {num(product?.reviewCount)} customer reviews
                                </span>
                            </div>

                            <div className="flex items-baseline gap-1 mb-5">
                                <span className="text-2xl font-semibold text-slate-900">
                                    {price(product?.price)}
                                </span>
                            </div>

                            <p className="text-slate-600 leading-relaxed text-base mb-8">
                                {product?.description}
                            </p>
                        </div>

                        <Separator className="mb-8 opacity-60"/>

                        <div className="space-y-6">
                            {isPurchasable ? (
                                <>
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <p className="text-sm font-medium text-slate-900">Quantity</p>
                                            <p className="text-xs text-slate-500">{product?.quantity} items available</p>
                                        </div>
                                        <div className="flex items-center gap-1 bg-white p-1 rounded-lg border border-slate-200">
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                onClick={decrementQuantity}
                                                disabled={quantity <= 1 || maxAvailable <= 0}
                                                className="h-8 w-8 rounded-md hover:bg-slate-100"
                                            >
                                                <Minus className="h-3.5 w-3.5"/>
                                            </Button>
                                            <span className="w-9 text-center font-medium text-sm text-slate-900">{maxAvailable <= 0 ? 0 : quantity}</span>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                onClick={incrementQuantity}
                                                disabled={quantity >= maxAvailable}
                                                className="h-8 w-8 rounded-md hover:bg-slate-100"
                                            >
                                                <Plus className="h-3.5 w-3.5"/>
                                            </Button>
                                        </div>
                                    </div>

                                    <div className="flex flex-col sm:flex-row gap-3">
                                        <Button
                                            onClick={handleAddToCart}
                                            className="flex-1 h-10"
                                            disabled={maxAvailable <= 0}
                                        >
                                            <ShoppingCart className="h-4 w-4 mr-2"/>
                                            {maxAvailable <= 0 ? 'Limit Reached' : 'Add to Cart'}
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="icon"
                                            aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
                                            onClick={() => product?.id && toggleWishlist(product.id)}
                                            className={cn(
                                                "h-10 w-10 border-slate-200 hover:bg-slate-50",
                                                wishlisted ? "text-red-500 border-red-200 bg-red-50" : "text-slate-500 hover:text-red-500"
                                            )}
                                        >
                                            <Heart className={cn("h-5 w-5", wishlisted && "fill-current")}/>
                                        </Button>
                                    </div>
                                </>
                            ) : (
                                <div className="p-6 rounded-xl bg-red-50 border border-red-200 flex flex-col items-center text-center gap-3">
                                    <div className="w-10 h-10 rounded-lg bg-red-100 flex items-center justify-center text-red-600">
                                        <ShoppingCart className="h-5 w-5"/>
                                    </div>
                                    <div>
                                        <h3 className="text-base font-semibold text-red-900 mb-1">
                                            {product?.status && product.status !== PRODUCT_STATUS.AVAILABLE ? product.status : "Out of Stock"}
                                        </h3>
                                        <p className="text-sm text-red-700">
                                            {product?.status === PRODUCT_STATUS.COMING_SOON
                                                ? "This item is coming soon and is not yet available to purchase."
                                                : product?.status === PRODUCT_STATUS.DISCONTINUED
                                                    ? "This product has been discontinued."
                                                    : "This item is currently unavailable."}
                                        </p>
                                    </div>
                                    {product?.status !== PRODUCT_STATUS.DISCONTINUED && (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
                                            onClick={() => product?.id && toggleWishlist(product.id)}
                                            className={cn(
                                                "border-slate-200 bg-white hover:bg-slate-50",
                                                wishlisted ? "text-red-600 border-red-200" : "text-slate-700"
                                            )}
                                        >
                                            <Heart className={cn("h-4 w-4 mr-1.5", wishlisted && "fill-current")}/>
                                            {wishlisted ? "Wishlisted" : "Save to Wishlist"}
                                        </Button>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                <>
                    <div className="flex items-center justify-between mb-6">
                        <h2 className="text-xl font-semibold text-slate-900 tracking-tight">Customer Reviews</h2>
                        <div className="h-px flex-1 bg-slate-200 mx-6"/>
                    </div>
                    <div className="grid lg:grid-cols-12 gap-8">
                        <div className="lg:col-span-7 min-w-0">
                            <div className={cn("space-y-4 transition-opacity", isReviewsFetching && !isReviewsPending && "opacity-60")}>
                                {isReviewsPending && reviews.length === 0 ? (
                                    Array.from({length: 3}).map((_, idx) => (
                                        <div key={idx} className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm space-y-3">
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-3">
                                                    <Skeleton className="h-9 w-9 rounded-full"/>
                                                    <div className="space-y-1.5">
                                                        <Skeleton className="h-4 w-28"/>
                                                        <Skeleton className="h-3 w-20"/>
                                                    </div>
                                                </div>
                                                <Skeleton className="h-4 w-20"/>
                                            </div>
                                            <Skeleton className="h-4 w-full"/>
                                            <Skeleton className="h-4 w-4/5"/>
                                        </div>
                                    ))
                                ) : reviews?.length > 0 ? (
                                    <>
                                        {reviews.map((review) => (
                                            <ReviewCard key={review.id} review={review} productId={id}/>
                                        ))}
                                        {reviewsTotalPages > 1 && (
                                            <div className="flex items-center justify-between pt-2">
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    disabled={reviewsPage <= 0}
                                                    onClick={() => setReviewsPage((p) => Math.max(0, p - 1))}
                                                >
                                                    Previous
                                                </Button>
                                                <span className="text-xs text-slate-500">
                                                    Page {reviewsPage + 1} of {reviewsTotalPages}
                                                </span>
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    disabled={reviewsPage + 1 >= reviewsTotalPages}
                                                    onClick={() => setReviewsPage((p) => p + 1)}
                                                >
                                                    Next
                                                </Button>
                                            </div>
                                        )}
                                    </>
                                ) : (
                                    <EmptyState
                                        icon={Star}
                                        title="No reviews yet"
                                        description="Be the first to share your thoughts about this product."
                                        className="py-10"
                                    />
                                )}
                            </div>
                        </div>

                        <div className="lg:col-span-5 min-w-0 space-y-6">
                            {user?.id ? (
                                <ReviewSave/>
                            ) : (
                                <div className="bg-white rounded-xl p-6 border border-slate-200 text-center shadow-sm">
                                    <p className="text-sm text-slate-600 mb-2">Want to share your thoughts?</p>
                                    <Link to="/auth/login" state={{ from: location }} className="text-sm text-blue-600 font-medium hover:underline">Login to write a review</Link>
                                </div>
                            )}
                        </div>
                    </div>
                </>
            </div>
        </div>
    )
}
