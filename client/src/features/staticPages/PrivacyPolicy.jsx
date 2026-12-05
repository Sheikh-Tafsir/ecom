import {Card, CardContent} from "@/components/ui/card";
import SEO from "@/common/SEO";
import {APP_NAME} from "@/utils/Utils";

const PrivacyPolicy = () => {
    return (
        <div className="bg-slate-50 min-h-screen py-8 md:py-10 px-4 sm:px-6 lg:px-10">
            <SEO
                title={`Privacy Policy | ${APP_NAME}`}
                description={`Read ${APP_NAME}'s privacy policy to understand how we collect, use, and protect your personal information.`}
                canonicalUrl="/privacy"
                ogType="website"
            />
            <div className="w-full max-w-4xl mx-auto space-y-6">
                <div>
                    <p className="text-xs font-medium text-blue-600 mb-1">Legal</p>
                    <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight">Privacy Policy</h1>
                </div>

                <Card className="border border-slate-200 shadow-sm rounded-xl bg-white">
                    <CardContent className="p-6 sm:p-8 text-slate-700 leading-relaxed space-y-6 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-slate-900 [&_h2]:pt-2">
                        <p>
                            Your privacy matters to us. This policy outlines how {APP_NAME} collects, handles, and protects your account and order information.
                        </p>
                        <div>
                            <h2>1. Information We Collect</h2>
                            <p className="mt-2">
                                We only request personal information needed to fulfill orders, verify your account, and deliver customer support.
                            </p>
                        </div>
                        <div>
                            <h2>2. How We Use Information</h2>
                            <p className="mt-2">
                                Your details are used solely to process purchases, send delivery updates, and maintain a secure shopping experience.
                            </p>
                        </div>
                        <div>
                            <h2>3. Data Retention</h2>
                            <p className="mt-2">
                                We retain collected information only for as long as necessary to provide requested services or comply with legal obligations.
                            </p>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
};

export default PrivacyPolicy;
