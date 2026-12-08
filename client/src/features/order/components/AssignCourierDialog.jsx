import {useEffect, useMemo, useRef, useState} from "react";
import {Check, Search, Truck} from "lucide-react";

import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {Badge} from "@/components/ui/badge";
import {Button} from "@/components/ui/button";
import {ButtonLoading} from "@/components/common/ButtonLoading";
import {Input} from "@/components/ui/input";
import {Label} from "@/components/ui/label";
import {Skeleton} from "@/components/ui/skeleton";
import {UserAvatar} from "@/components/common/UserAvatar";
import {cn} from "@/lib/utils";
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
    const [searchTerm, setSearchTerm] = useState("");
    const [comment, setComment] = useState("");
    const initializedSelectionRef = useRef(false);

    useEffect(() => {
        if (!open) {
            initializedSelectionRef.current = false;
            setSelectedCourierId("");
            setSearchTerm("");
            setComment("");
            return;
        }
        if (initializedSelectionRef.current) {
            return;
        }
        if (order?.deliveryManId) {
            setSelectedCourierId(String(order.deliveryManId));
            initializedSelectionRef.current = true;
        } else {
            setSelectedCourierId("");
            initializedSelectionRef.current = true;
        }
    }, [open, order?.deliveryManId]);

    const normalizedQuery = searchTerm.trim().toLowerCase();
    const hasSearchQuery = normalizedQuery.length > 0;

    const filteredDeliveryMen = useMemo(() => {
        if (!hasSearchQuery) return [];
        return deliveryMen.filter((courier) =>
            String(courier.name || "").toLowerCase().includes(normalizedQuery)
        );
    }, [deliveryMen, hasSearchQuery, normalizedQuery]);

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
    const selectedCourier = deliveryMen.find(
        (courier) => String(courier.id) === String(selectedCourierId)
    );

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="w-[calc(100%-2rem)] sm:max-w-[460px] max-h-[90vh] overflow-y-auto">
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
                                ? "Search for an active delivery partner to ship this order and open its delivery chat."
                                : "Search and select a courier to transfer order delivery chat access."}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-4 py-4">
                        <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                                <Label htmlFor="courier-search" className="text-xs font-medium text-slate-700">
                                    Delivery Personnel <span className="text-red-600 ml-0.5">*</span>
                                </Label>
                                {!isLoading && hasSearchQuery && (
                                    <span className="text-[11px] text-slate-500">
                                        {filteredDeliveryMen.length} {filteredDeliveryMen.length === 1 ? "match" : "matches"}
                                    </span>
                                )}
                            </div>
                            {isLoading ? (
                                <div className="space-y-2 rounded-lg border border-slate-200 p-2.5">
                                    {[1, 2].map((idx) => (
                                        <div key={idx} className="flex items-center gap-3 p-1.5">
                                            <Skeleton className="h-8 w-8 rounded-full"/>
                                            <Skeleton className="h-4 flex-1"/>
                                        </div>
                                    ))}
                                </div>
                            ) : deliveryMen.length === 0 ? (
                                <div className="p-3 rounded-lg border border-amber-200 bg-amber-50 text-xs text-amber-800">
                                    No active delivery personnel found. Assign the Delivery Man role in Users first.
                                </div>
                            ) : (
                                <>
                                    <div className="relative">
                                        <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"/>
                                        <Input
                                            id="courier-search"
                                            type="search"
                                            placeholder="Search delivery personnel..."
                                            value={searchTerm}
                                            onChange={(e) => setSearchTerm(e.target.value)}
                                            className="h-10 pl-9 rounded-lg border-slate-200"
                                        />
                                    </div>

                                    {selectedCourier && (
                                        <div className="flex items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2 text-xs text-slate-700">
                                            <span className="flex items-center gap-2.5 min-w-0">
                                                <UserAvatar
                                                    name={selectedCourier.name}
                                                    image={selectedCourier.image}
                                                    size="sm"
                                                />
                                                <span className="truncate font-medium text-slate-900">
                                                    {selectedCourier.name}
                                                </span>
                                                <Badge variant="secondary" className="text-[10px] font-medium px-1.5 py-0 h-5 shrink-0">
                                                    {order?.deliveryManId && String(order.deliveryManId) === String(selectedCourier.id) ? "Assigned" : "Selected"}
                                                </Badge>
                                            </span>
                                            <Check className="h-4 w-4 text-blue-600 shrink-0"/>
                                        </div>
                                    )}

                                    <div
                                        role="listbox"
                                        aria-label="Delivery personnel search results"
                                        className="max-h-52 overflow-y-auto space-y-1.5 rounded-lg border border-slate-200 bg-white p-1.5"
                                    >
                                        {!hasSearchQuery ? (
                                            <div className="py-5 px-3 text-center">
                                                <p className="text-xs text-slate-500">
                                                    Type a courier name above to search delivery personnel
                                                </p>
                                            </div>
                                        ) : filteredDeliveryMen.length === 0 ? (
                                            <div className="py-5 text-center space-y-1.5">
                                                <p className="text-xs text-slate-500">
                                                    No delivery personnel match &ldquo;{searchTerm.trim()}&rdquo;
                                                </p>
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => setSearchTerm("")}
                                                    className="h-7 px-2.5 text-xs text-blue-600 hover:text-blue-700"
                                                >
                                                    Clear search
                                                </Button>
                                            </div>
                                        ) : (
                                            filteredDeliveryMen.map((courier) => {
                                                const courierId = String(courier.id);
                                                const isSelected = String(selectedCourierId) === courierId;
                                                const isCurrentlyAssigned =
                                                    Boolean(order?.deliveryManId) &&
                                                    String(order.deliveryManId) === courierId;
                                                return (
                                                    <button
                                                        key={courier.id}
                                                        type="button"
                                                        role="option"
                                                        aria-selected={isSelected}
                                                        onClick={() => setSelectedCourierId(courierId)}
                                                        className={cn(
                                                            "w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-lg border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/20",
                                                            isSelected
                                                                ? "border-blue-500 bg-blue-50/70"
                                                                : "border-transparent hover:bg-slate-50"
                                                        )}
                                                    >
                                                        <span className="flex items-center gap-3 min-w-0">
                                                            <UserAvatar
                                                                name={courier.name}
                                                                image={courier.image}
                                                                size="md"
                                                            />
                                                            <span className="truncate text-sm font-medium text-slate-900">
                                                                {courier.name}
                                                            </span>
                                                            {isCurrentlyAssigned && (
                                                                <Badge variant="secondary" className="text-[10px] font-medium px-1.5 py-0 h-5 shrink-0">
                                                                    Current
                                                                </Badge>
                                                            )}
                                                        </span>
                                                        {isSelected && (
                                                            <Check className="h-4 w-4 text-blue-600 shrink-0"/>
                                                        )}
                                                    </button>
                                                );
                                            })
                                        )}
                                    </div>
                                </>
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

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            disabled={isSubmitting}
                            className="h-10 rounded-lg border-slate-200"
                            onClick={() => onOpenChange(false)}
                        >
                            Cancel
                        </Button>
                        {isSubmitting ? (
                            <ButtonLoading className="w-auto h-10 px-5 rounded-lg bg-blue-600"/>
                        ) : (
                            <Button
                                type="submit"
                                disabled={!selectedCourierId || deliveryMen.length === 0 || isUnchanged}
                                className="h-10 px-5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white"
                            >
                                {isDispatchMode
                                    ? "Mark Shipped & Assign"
                                    : order?.deliveryManId
                                        ? "Save Courier"
                                        : "Assign Courier"}
                            </Button>
                        )}
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
};

export default AssignCourierDialog;
