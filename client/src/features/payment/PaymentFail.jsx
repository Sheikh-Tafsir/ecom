import {useState} from "react";
import {useSearchParams, useNavigate} from "react-router-dom";
import {XCircle, RefreshCw, Eye, AlertCircle, ShoppingCart} from "lucide-react";

import {Button} from "@/components/ui/button";
import {useUserStore} from "@/store/useUserStore";
import {TOAST_TYPE} from "@/constants/app.constants";
import {retryOrderPayment} from "@/features/order/orderApi";
import {toastify} from "@/common/toastify.js";
import {Card, CardContent, CardHeader, CardTitle, CardDescription} from "@/components/ui/card";
import {cn} from "@/lib/utils";

export default function PaymentFail() {
    const navigate = useNavigate();
    const {user} = useUserStore();
    const [isRetrying, setIsRetrying] = useState(false);

    const [params] = useSearchParams();
    const reason = params.get("reason") || "Payment was not completed.";
    const orderId = params.get("orderId") || undefined;

    const handleRetry = async () => {
        setIsRetrying(true);
        try {
            const paymentUrl = await retryOrderPayment(orderId, user?.id);
            if (paymentUrl) {
                window.location.assign(paymentUrl);
            } else {
                toastify(TOAST_TYPE.ERROR, "Failed to get payment URL.");
            }
        } catch {
            toastify(TOAST_TYPE.ERROR, "Failed to initiate payment. Please try again later.");
        } finally {
            setIsRetrying(false);
        }
    };

    return (
        <div className="min-h-[80vh] flex items-center justify-center p-4 bg-slate-50/50">
            <Card
                className="max-w-md w-full border border-slate-200 shadow-sm rounded-xl overflow-hidden bg-white">
                <CardHeader className="bg-rose-50 border-b border-rose-100 p-6 text-center">
                    <div className="flex justify-center mb-3">
                        <div className="p-2.5 bg-rose-600 rounded-full text-white">
                            <XCircle className="h-8 w-8"/>
                        </div>
                    </div>
                    <CardTitle className="text-xl font-semibold text-slate-900">Payment Failed</CardTitle>
                    <CardDescription className="text-sm text-rose-700 mt-1">
                        We couldn&apos;t process your payment.
                    </CardDescription>
                </CardHeader>

                <CardContent className="p-6 space-y-5">
                    <div className="p-4 rounded-lg bg-rose-50 border border-rose-200 flex items-start gap-3">
                        <AlertCircle className="h-5 w-5 text-rose-600 mt-0.5 flex-shrink-0"/>
                        <div className="space-y-1 min-w-0 flex-1">
                            <p className="text-xs font-medium text-rose-800">Reason</p>
                            <p className="text-sm font-medium text-rose-900 leading-snug break-words">
                                {reason === "out_of_stock"
                                    ? "One or more items in your order are no longer available in stock."
                                    : reason}
                            </p>
                        </div>
                    </div>

                    <div className="text-center space-y-2">
                        <p className="text-sm text-slate-600">
                            Don&apos;t worry, your order has been placed as <span className="font-medium text-slate-900">Pending</span>. You can try paying again or pay
                            via Cash on Delivery.
                        </p>
                    </div>

                    <div className="space-y-2.5 pt-1">
                        {orderId && (
                            <>
                                <Button
                                    type="button"
                                    onClick={handleRetry}
                                    disabled={isRetrying}
                                    className="w-full h-10 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors"
                                >
                                    <RefreshCw
                                        className={cn("h-4 w-4 mr-2", isRetrying && "animate-spin")}/>
                                    {isRetrying ? "Initiating Payment..." : "Try Paying Again"}
                                </Button>

                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => navigate(`/orders/${orderId}`)}
                                    className="w-full h-10 border-slate-200 text-slate-700 font-medium rounded-lg hover:bg-slate-50 transition-colors"
                                >
                                    <Eye className="h-4 w-4 mr-2"/>
                                    View My Order
                                </Button>
                            </>
                        )}

                        <Button
                            type="button"
                            variant="ghost"
                            onClick={() => navigate("/products")}
                            className="w-full h-10 text-slate-600 font-medium rounded-lg hover:text-slate-800 transition-colors"
                        >
                            <ShoppingCart className="h-4 w-4 mr-2"/>
                            Return to Shop
                        </Button>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
