import {Button} from "@/components/ui/button";
import BannerSlider from "@/features/homepage/BannerSlider";
import Faqs from "./Faqs";
import {useNavigate} from "react-router-dom";
import SEO from "@/common/SEO";
import {APP_NAME} from "@/utils/Utils";

const Homepage = () => {
    const navigate = useNavigate();

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col">
            <SEO
                title={`${APP_NAME} | Modern Online Store & Exclusive Collections`}
                description={`Shop the latest trends, electronics, and lifestyle products at ${APP_NAME}. Enjoy fast shipping, seamless checkout, and 24/7 customer care.`}
                canonicalUrl="/"
                ogType="website"
                schema={{
                    "@context": "https://schema.org",
                    "@type": "WebSite",
                    name: APP_NAME,
                    url: typeof window !== "undefined" ? window.location.origin : "https://visored-shop.com",
                    potentialAction: {
                        "@type": "SearchAction",
                        target: `${typeof window !== "undefined" ? window.location.origin : "https://visored-shop.com"}/products?search={search_term_string}`,
                        "query-input": "required name=search_term_string",
                    },
                }}
            />
            <div className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 py-6">
                <BannerSlider/>
            </div>

            <div className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10">
                <div className="relative min-h-[340px] md:min-h-[400px] w-full overflow-hidden flex items-center bg-slate-900 border border-slate-800 rounded-xl shadow-sm">
                    <div className="px-6 sm:px-12 py-12 w-full">
                        <div className="max-w-2xl">
                            <h1 className="text-3xl sm:text-4xl md:text-5xl font-semibold text-white leading-tight tracking-tight mb-4">
                                Welcome to {APP_NAME}
                            </h1>
                            <p className="text-base sm:text-lg text-slate-300 mb-8 leading-relaxed max-w-xl">
                                Discover our curated collection of everyday essentials, electronics, and lifestyle favorites with seamless checkout and live delivery tracking.
                            </p>
                            <Button
                                type="button"
                                className="h-11 px-6 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm"
                                onClick={() => navigate("/products")}
                            >
                                Shop Now
                            </Button>
                        </div>
                    </div>
                </div>
            </div>

            <Faqs/>
        </div>
    );
};

export default Homepage;
