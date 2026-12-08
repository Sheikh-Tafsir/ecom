import {useState} from "react";
import {RefreshCw, Search} from "lucide-react";

import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {Label} from "@/components/ui/label";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import {ButtonLoading} from "@/components/common/ButtonLoading";
import StatusBadge from "@/components/common/StatusBadge";
import {ORDER_STATUS} from "@/constants/order.constants";
import {price, text} from "@/utils/DisplayUtils";

const OrderAdminPaymentCard = ({
    orderStatus,
    paymentSummary,
    bkashQueryResult,
    queryBkashMutation,
    refundMutation,
}) => {
    const [isRefundOpen, setIsRefundOpen] = useState(false);
    const [refundReason, setRefundReason] = useState("Customer request");

    if (!paymentSummary) {
        return null;
    }

    const canRefundBkash =
        Boolean(paymentSummary.paymentIntentId) &&
        Boolean(paymentSummary.transactionId) &&
        paymentSummary.status === "Completed" &&
        [ORDER_STATUS.ACCEPTED, ORDER_STATUS.LOST, ORDER_STATUS.RETURNED].includes(orderStatus);

    const handleConfirmRefund = () => {
        if (refundMutation.isPending) return;
        refundMutation.mutate(refundReason, {
            onSuccess: () => setIsRefundOpen(false),
        });
    };

    return (
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">
                    bKash Record
                </span>
                <StatusBadge variant={paymentSummary.status === "Completed" ? "emerald" : "amber"}>
                    {paymentSummary.status}
                </StatusBadge>
            </div>
            <div className="text-xs space-y-1 text-slate-600 break-all">
                <p><span className="font-medium text-slate-700">Payment ID:</span> {text(paymentSummary.paymentIntentId)}</p>
                <p><span className="font-medium text-slate-700">Trx ID:</span> {text(paymentSummary.transactionId)}</p>
                <p><span className="font-medium text-slate-700">Invoice:</span> {text(paymentSummary.merchantInvoiceNumber)}</p>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
                {paymentSummary.paymentIntentId && (
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={queryBkashMutation.isPending}
                        onClick={() => queryBkashMutation.mutate(paymentSummary.paymentIntentId)}
                        className="flex-1 text-xs"
                    >
                        <Search className="h-3.5 w-3.5 mr-1"/>
                        Query bKash
                    </Button>
                )}

                {canRefundBkash && (
                    <Dialog open={isRefundOpen} onOpenChange={setIsRefundOpen}>
                        <DialogTrigger asChild>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="flex-1 text-xs border-red-200 text-red-600 hover:bg-red-50"
                            >
                                <RefreshCw className="h-3.5 w-3.5 mr-1"/>
                                Refund
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="w-[calc(100%-2rem)] sm:max-w-[420px] max-h-[90vh] overflow-y-auto">
                            <DialogHeader>
                                <DialogTitle>Refund bKash Payment</DialogTitle>
                                <DialogDescription>
                                    Refund {price(paymentSummary.amount)} for TrxID {paymentSummary.transactionId}.
                                </DialogDescription>
                            </DialogHeader>
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    handleConfirmRefund();
                                }}
                                className="space-y-4"
                            >
                                <div className="space-y-1.5 pt-1">
                                    <Label htmlFor="refund-reason" className="text-xs font-medium text-slate-700">
                                        Reason
                                    </Label>
                                    <Input
                                        id="refund-reason"
                                        value={refundReason}
                                        onChange={(e) => setRefundReason(e.target.value)}
                                        placeholder="Customer request"
                                        className="h-10"
                                    />
                                </div>
                                <DialogFooter className="pt-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        disabled={refundMutation.isPending}
                                        onClick={() => setIsRefundOpen(false)}
                                    >
                                        Cancel
                                    </Button>
                                    {refundMutation.isPending ? (
                                        <ButtonLoading variant="destructive" label="Refunding..."/>
                                    ) : (
                                        <Button type="submit" variant="destructive">
                                            Confirm Refund
                                        </Button>
                                    )}
                                </DialogFooter>
                            </form>
                        </DialogContent>
                    </Dialog>
                )}
            </div>

            {bkashQueryResult && (
                <pre className="text-[11px] bg-white p-2 rounded border border-slate-200 overflow-x-auto max-h-40">
                    {JSON.stringify(bkashQueryResult, null, 2)}
                </pre>
            )}
        </div>
    );
};

export default OrderAdminPaymentCard;
