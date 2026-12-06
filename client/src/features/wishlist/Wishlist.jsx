import {Link} from "react-router-dom";
import {Heart, ShoppingBag} from "lucide-react";
import {Button} from "@/components/ui/button";
import ProductCard from "@/features/product/ProductCard";
import CardGridSkeleton from "@/components/common/CardGridSkeleton";
import {BackButton} from "@/components/common/BackButton";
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
                <BackButton url="/products"/>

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
                    <div className="bg-white rounded-xl border border-slate-200 shadow-sm py-20 flex flex-col items-center justify-center text-center px-4">
                        <div className="w-12 h-12 rounded-lg bg-red-50 flex items-center justify-center text-red-500 mb-4">
                            <Heart className="h-6 w-6"/>
                        </div>
                        <h2 className="text-lg font-semibold text-slate-900 mb-1">Your wishlist is empty</h2>
                        <p className="text-sm text-slate-500 max-w-sm mb-6">
                            Save products you love by tapping the heart icon so you can find them easily later.
                        </p>
                        <Link to="/products">
                            <Button className="h-10 px-5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium">
                                <ShoppingBag className="h-4 w-4 mr-2"/>
                                Explore Products
                            </Button>
                        </Link>
                    </div>
                )}
            </div>
        </div>
    );
}
