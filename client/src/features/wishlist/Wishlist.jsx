import {Link} from "react-router-dom";
import {Heart, ShoppingBag} from "lucide-react";
import {Button} from "@/components/ui/button";
import ProductCard from "@/features/product/ProductCard";
import PageLoadingOverlay from "@/components/common/pageLoadingOverlay/PageLoadingOverlay";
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
            {isLoading && <PageLoadingOverlay/>}

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
                <BackButton url="/products"/>

                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mt-4 mb-10">
                    <div>
                        <h1 className="text-4xl font-bold text-slate-900 tracking-tight mb-2 flex items-center gap-3">
                            <Heart className="h-8 w-8 text-red-500 fill-red-500"/>
                            My Wishlist
                        </h1>
                        <p className="text-slate-500 font-medium">
                            {products.length} {products.length === 1 ? "item" : "items"} saved for later
                        </p>
                    </div>
                </div>

                {products.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
                        {products.map((product) => (
                            <ProductCard key={product.id} product={product}/>
                        ))}
                    </div>
                ) : (
                    <div className="bg-white rounded-3xl border border-slate-100 shadow-sm py-24 flex flex-col items-center justify-center text-center px-4">
                        <div className="w-20 h-20 rounded-full bg-red-50 flex items-center justify-center text-red-400 mb-6">
                            <Heart className="h-10 w-10"/>
                        </div>
                        <h2 className="text-2xl font-bold text-slate-900 mb-2">Your wishlist is empty</h2>
                        <p className="text-slate-500 max-w-sm mb-8 font-medium">
                            Save products you love by tapping the heart icon so you can find them easily later.
                        </p>
                        <Link to="/products">
                            <Button className="h-12 px-8 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-lg shadow-blue-200">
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
