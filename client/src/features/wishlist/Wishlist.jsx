import {Link} from "react-router-dom";
import {Heart, ShoppingBag} from "lucide-react";
import {Button} from "@/components/ui/button";
import ProductCard from "@/features/product/ProductCard";
import CardGridSkeleton from "@/components/common/CardGridSkeleton";
import {BackButton} from "@/components/common/BackButton";
import {EmptyState} from "@/components/common/EmptyState";
import {useWishlistItems} from "./hooks/useWishlist";
import SEO from "@/common/SEO";

export default function Wishlist() {
    const {data: products = [], isLoading} = useWishlistItems();

    return (
        <div className="bg-slate-50 min-h-screen">
            <SEO
                title="My Wishlist | Aspire"
                description="View and manage your saved favorite products."
                canonicalUrl="/wishlist"
                ogType="website"
            />

            <div className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 pt-3 pb-8 md:pt-4 md:pb-10">
                <BackButton url="/products" label="Back to Products"/>

                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mt-3 mb-8">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight mb-1 flex items-center gap-2.5">
                            <Heart className="h-6 w-6 text-red-500 fill-red-500"/>
                            My Wishlist
                        </h1>
                        <p className="text-sm text-slate-500">
                            {products.length} {products.length === 1 ? "item" : "items"} saved for later
                        </p>
                    </div>
                </div>

                {isLoading ? (
                    <CardGridSkeleton count={5}/>
                ) : products.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-6">
                        {products.map((product) => (
                            <ProductCard key={product.id} product={product}/>
                        ))}
                    </div>
                ) : (
                    <EmptyState
                        icon={Heart}
                        title="Your wishlist is empty"
                        description="Save products you love by tapping the heart icon so you can find them easily later."
                        className="py-20 px-4"
                        action={
                            <Button asChild className="h-10 px-5">
                                <Link to="/products">
                                    <ShoppingBag className="h-4 w-4 mr-2"/>
                                    Explore Products
                                </Link>
                            </Button>
                        }
                    />
                )}
            </div>
        </div>
    );
}
