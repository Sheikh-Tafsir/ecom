import {Card, CardContent} from "@/components/ui/card";
import SEO from "@/common/SEO";
import {APP_NAME} from "@/utils/Utils";

const TermsOfService = () => {
    return (
        <div className="bg-slate-50 min-h-screen py-8 md:py-10 px-4 sm:px-6 lg:px-10">
            <SEO
                title={`Terms of Service | ${APP_NAME}`}
                description={`Review the terms and guidelines governing the use of ${APP_NAME}'s services.`}
                canonicalUrl="/terms"
                ogType="website"
            />
            <div className="w-full max-w-4xl mx-auto space-y-6">
                <div>
                    <p className="text-xs font-medium text-blue-600 mb-1">Legal</p>
                    <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight">Terms of Service</h1>
                </div>

                <Card className="border border-slate-200 shadow-sm rounded-xl bg-white">
                    <CardContent className="p-6 sm:p-8 text-slate-700 leading-relaxed space-y-6 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-slate-900 [&_h2]:pt-2">
                        <p>
                            By accessing and shopping on {APP_NAME}, you agree to be bound by these terms of service and all applicable local regulations.
                        </p>
                        <div>
                            <h2>1. Account Responsibilities</h2>
                            <p className="mt-2">
                                You are responsible for safeguarding your account credentials and ensuring your delivery contact details are accurate.
                            </p>
                        </div>
                        <div>
                            <h2>2. Orders &amp; Availability</h2>
                            <p className="mt-2">
                                Orders are confirmed subject to real-time stock availability. Pending Cash on Delivery orders may be cancelled prior to approval.
                            </p>
                        </div>
                        <div>
                            <h2>3. Limitations</h2>
                            <p className="mt-2">
                                In no event shall {APP_NAME} or its suppliers be liable for indirect or consequential damages arising from service interruptions.
                            </p>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
};

export default TermsOfService;
