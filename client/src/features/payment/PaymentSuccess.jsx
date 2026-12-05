import {useNavigate, useSearchParams} from "react-router-dom";
import {CheckCircle2, ShoppingBag, ArrowRight, Receipt} from "lucide-react";

import {Button} from "@/components/ui/button";
import {Card, CardContent, CardHeader, CardTitle, CardDescription} from "@/components/ui/card";
import {Separator} from "@/components/ui/separator";
import {text, price} from "@/utils/DisplayUtils";

export default function PaymentSuccess() {
    const navigate = useNavigate();

    const [params] = useSearchParams();
    const paymentID = params.get("paymentID");
    const trxID = params.get("trxID");
    const amount = params.get("amount");
    const orderId = params.get("orderId") || undefined;

    return (
        <div className="min-h-[80vh] flex items-center justify-center p-4 bg-slate-50/50">
            <Card className="max-w-md w-full border border-slate-200 shadow-sm rounded-xl overflow-hidden bg-white">
                <CardHeader className="bg-emerald-50 border-b border-emerald-100 p-6 text-center">
                    <div className="flex justify-center mb-3">
                        <div className="p-2.5 bg-emerald-600 rounded-full text-white">
                            <CheckCircle2 className="h-8 w-8" />
                        </div>
                    </div>
                    <CardTitle className="text-xl font-semibold text-slate-900">Payment Successful</CardTitle>
                    <CardDescription className="text-sm text-emerald-700 mt-1">
                        Your transaction has been completed successfully.
                    </CardDescription>
                </CardHeader>
                
                <CardContent className="p-6 space-y-5">
                    <div className="bg-slate-50 rounded-lg p-4 border border-slate-200 space-y-3">
                        <div className="flex items-center gap-2 mb-1">
                            <Receipt className="h-4 w-4 text-slate-500" />
                            <span className="text-xs font-medium text-slate-600">Transaction Details</span>
                        </div>
                        
                        <div className="flex justify-between items-center gap-4 text-sm">
                            <span className="text-slate-500 shrink-0">Payment ID</span>
                            <span className="text-slate-900 font-medium font-mono truncate min-w-0">{text(paymentID)}</span>
                        </div>
                        
                        <div className="flex justify-between items-center gap-4 text-sm">
                            <span className="text-slate-500 shrink-0">Transaction ID</span>
                            <span className="text-slate-900 font-medium font-mono truncate min-w-0">{text(trxID)}</span>
                        </div>
                        
                        <Separator className="opacity-50" />
                        
                        <div className="flex justify-between items-center pt-1">
                            <span className="text-sm font-medium text-slate-800">Total Amount Paid</span>
                            <span className="text-xl font-semibold text-emerald-700">
                                {amount ? price(amount, "৳") : "Confirmed"}
                            </span>
                        </div>
                    </div>

                    <div className="space-y-2.5 pt-1">
                        {orderId && (
                            <Button 
                                type="button"
                                onClick={() => navigate(`/orders/${orderId}`)} 
                                className="w-full h-10 bg-slate-900 hover:bg-slate-800 text-white font-medium rounded-lg transition-colors group"
                            >
                                View Order Details
                                <ArrowRight className="h-4 w-4 ml-2 group-hover:translate-x-0.5 transition-transform" />
                            </Button>
                        )}
                        
                        <Button 
                            type="button"
                            variant="outline" 
                            onClick={() => navigate("/products")} 
                            className="w-full h-10 border-slate-200 text-slate-700 font-medium rounded-lg hover:bg-slate-50 transition-colors"
                        >
                            <ShoppingBag className="h-4 w-4 mr-2" />
                            Continue Shopping
                        </Button>
                    </div>

                    <p className="text-center text-xs text-slate-400 pt-1">
                        A confirmation email has been sent to your inbox.
                    </p>
                </CardContent>
            </Card>
        </div>
    );
}