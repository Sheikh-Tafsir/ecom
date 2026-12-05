import {Card, CardContent} from "@/components/ui/card";
import SEO from "@/common/SEO";
import {APP_NAME} from "@/utils/Utils";

const AboutUs = () => {
    return (
        <div className="bg-slate-50 min-h-screen py-8 md:py-10 px-4 sm:px-6 lg:px-10">
            <SEO
                title={`About Us | ${APP_NAME}`}
                description={`Learn about ${APP_NAME}'s mission to provide exceptional shopping experiences and reliable delivery.`}
                canonicalUrl="/about"
                ogType="website"
            />
            <div className="w-full max-w-4xl mx-auto space-y-6">
                <div>
                    <p className="text-xs font-medium text-blue-600 mb-1">Company</p>
                    <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight">About Us</h1>
                </div>

                <Card className="border border-slate-200 shadow-sm rounded-xl bg-white">
                    <CardContent className="p-6 sm:p-8 text-slate-700 leading-relaxed space-y-6 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-slate-900 [&_h2]:pt-2">
                        <p>
                            Welcome to {APP_NAME}. We are dedicated to delivering curated everyday essentials, technology, and apparel with transparent pricing and dependable doorstep delivery.
                        </p>
                        <div>
                            <h2>Our Mission</h2>
                            <p className="mt-2">
                                Our mission is to pair quality products with attentive customer service, real-time order updates, and effortless checkout experiences.
                            </p>
                        </div>
                        <div>
                            <h2>Our Promise</h2>
                            <p className="mt-2">
                                Every item in our store is backed by honest inventory availability, responsive in-app support, and hassle-free returns within 30 days of delivery.
                            </p>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
};

export default AboutUs;
