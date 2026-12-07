import {useEffect, useRef, useState} from "react";
import {Truck} from "lucide-react";

import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {Label} from "@/components/ui/label";
import {Skeleton} from "@/components/ui/skeleton";
import {useDeliveryMen} from "../hooks/useOrders";

const AssignCourierDialog = ({
    open,
    onOpenChange,
    order,
    mode = "ship",
    isSubmitting = false,
    onConfirm,
}) => {
    const {data: deliveryMen = [], isLoading} = useDeliveryMen({enabled: Boolean(open)});
    const [selectedCourierId, setSelectedCourierId] = useState("");
    const [comment, setComment] = useState("");
    const initializedSelectionRef = useRef(false);

    useEffect(() => {
        if (!open) {
            initializedSelectionRef.current = false;
            setSelectedCourierId("");
            setComment("");
            return;
        }
        if (initializedSelectionRef.current) {
            return;
        }
        if (order?.deliveryManId) {
            setSelectedCourierId(String(order.deliveryManId));
            initializedSelectionRef.current = true;
        } else if (deliveryMen.length === 1) {
            setSelectedCourierId(String(deliveryMen[0].id));
            initializedSelectionRef.current = true;
        } else if (deliveryMen.length > 0) {
            setSelectedCourierId("");
            initializedSelectionRef.current = true;
        }
    }, [open, order?.deliveryManId, deliveryMen]);

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!selectedCourierId || isSubmitting) return;
        onConfirm?.({
            deliveryManId: selectedCourierId,
            comment: comment.trim() || undefined,
        });
    };

    const isDispatchMode = mode === "ship";
    const isUnchanged =
        !isDispatchMode &&
        order?.deliveryManId &&
        String(order.deliveryManId) === String(selectedCourierId);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[440px]">
                <form onSubmit={handleSubmit}>
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Truck className="w-4 h-4 text-blue-600"/>
                            {isDispatchMode
                                ? "Dispatch Order & Assign Courier"
                                : order?.deliveryManId
                                    ? "Reassign Delivery Courier"
                                    : "Assign Delivery Courier"}
                        </DialogTitle>
                        <DialogDescription>
                            {isDispatchMode
                                ? "Select an active delivery partner to ship this order and open its delivery chat."
                                : "Selecting a new courier automatically transfers order delivery chat access."}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-4 py-4">
                        <div className="space-y-1.5">
                            <Label className="text-xs font-medium text-slate-700">Delivery Personnel</Label>
                            {isLoading ? (
                                <Skeleton className="h-10 w-full rounded-lg"/>
                            ) : deliveryMen.length === 0 ? (
                                <div className="p-3 rounded-lg border border-amber-200 bg-amber-50 text-xs text-amber-800">
                                    No active delivery personnel found. Assign the Delivery Man role in Users first.
                                </div>
                            ) : (
                                <Select value={selectedCourierId} onValueChange={setSelectedCourierId}>
                                    <SelectTrigger className="h-10 rounded-lg border-slate-200">
                                        <SelectValue placeholder="Choose delivery person..."/>
                                    </SelectTrigger>
                                    <SelectContent>
                                        {deliveryMen.map((courier) => (
                                            <SelectItem key={courier.id} value={String(courier.id)}>
                                                {courier.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="courier-note" className="text-xs font-medium text-slate-700">
                                Note (optional)
                            </Label>
                            <Input
                                id="courier-note"
                                placeholder={isDispatchMode ? "Dispatched via courier" : "Reason for reassignment"}
                                value={comment}
                                maxLength={500}
                                onChange={(e) => setComment(e.target.value)}
                                className="h-10 rounded-lg border-slate-200"
                            />
                        </div>
                    </div>

                    <DialogFooter className="gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            disabled={isSubmitting}
                            onClick={() => onOpenChange(false)}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            disabled={!selectedCourierId || deliveryMen.length === 0 || isSubmitting || isUnchanged}
                            className="bg-blue-600 hover:bg-blue-700 text-white"
                        >
                            {isSubmitting
                                ? "Saving..."
                                : isDispatchMode
                                    ? "Mark Shipped & Assign"
                                    : "Save Courier"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
};

export default AssignCourierDialog;
