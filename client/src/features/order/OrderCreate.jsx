import {useRef, useState} from "react";
import {Link} from "react-router-dom";
import {Package, ChevronRight, ShieldCheck, Clock, ShoppingBag} from "lucide-react";
import {useForm, Controller} from "react-hook-form";
import {zodResolver} from "@hookform/resolvers/zod";
import * as z from "zod";

import {Button} from "@/components/ui/button";
import {Card, CardContent, CardDescription, CardHeader, CardTitle} from "@/components/ui/card";
import {Input} from "@/components/ui/input";
import {Separator} from "@/components/ui/separator";
import {BackButton} from "@/components/common/BackButton";
import LocationPickerMap from "@/components/common/map/LocationPickerMap";
import {useCartStore} from "@/store/useCartStore";
import {useUserStore} from "@/store/useUserStore";
import {GLOBAL_ERROR} from "@/utils/ErrorUtils";
import {ButtonLoading} from "@/components/common/ButtonLoading";
import InputError from "@/components/common/InputError.jsx";
import InputReadOnly from "@/components/common/InputReadOnly";
import FormField from "@/components/common/FormField";
import {PAYMENT_METHOD} from "@/constants/order.constants";
import {cn} from "@/lib/utils";
import {alt, img, price, text} from "@/utils/DisplayUtils";
import {
    removeAllIdempotencyKeys,
    removeOrderIdempotencyKey,
    useCreateOrder,
} from "./hooks/useOrders";

const checkoutSchema = z.object({
    phone: z.string()
        .min(11, "Phone number must be 11 digits")
        .max(11, "Phone number must be 11 digits"),
    address: z.string().min(5, "Address must be at least 5 characters"),
    paymentMethod: z.string().min(1, "Please select a payment method"),
});

export default function OrderCreate() {
    const {user} = useUserStore();
    const {cart, getCartTotal, clearCart} = useCartStore();
    const cartTotal = getCartTotal();

    const {
        register,
        handleSubmit,
        setError,
        setValue,
        getValues,
        watch,
        control,
        reset,
        formState: {errors},
    } = useForm({
        resolver: zodResolver(checkoutSchema),
        defaultValues: {
            phone: "",
            address: "",
            paymentMethod: PAYMENT_METHOD.CASH_ON_DELIVERY,
        },
    });

    const [deliveryCoords, setDeliveryCoords] = useState(null);
    const [suggestedAddress, setSuggestedAddress] = useState("");
    const lastAutoFilledAddressRef = useRef("");
    const watchedAddress = watch("address");

    const cleanupAfterOrder = (preservePaymentKey = false) => {
        clearCart();
        reset();
        setDeliveryCoords(null);
        setSuggestedAddress("");
        lastAutoFilledAddressRef.current = "";
        if (preservePaymentKey) {
            removeOrderIdempotencyKey();
        } else {
            removeAllIdempotencyKeys();
        }
    };

    const checkoutMutation = useCreateOrder({
        cart,
        user,
        setError,
        onCleanup: cleanupAfterOrder,
    });

    if (!cart || cart.length === 0) {
        return (
            <div className="min-h-[75vh] bg-slate-50 flex flex-col items-center justify-center p-8 text-center">
                <div className="w-16 h-16 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mb-4">
                    <ShoppingBag className="h-8 w-8"/>
                </div>
                <h1 className="text-2xl font-semibold text-slate-900 mb-2 tracking-tight">Your cart is empty</h1>
                <p className="text-sm text-slate-500 max-w-sm mb-6">
                    Add products to your cart before proceeding to checkout.
                </p>
                <div className="flex items-center gap-4">
                    <BackButton url="/cart" label="Back to Cart"/>
                    <Button asChild className="h-10 px-6">
                        <Link to="/products">Browse Products</Link>
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <div className="bg-slate-50 min-h-screen">
            <div className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 pt-3 pb-8 md:pt-4 md:pb-8 space-y-4">
                <BackButton url="/cart" label="Back to Cart"/>

                <div>
                    <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight mb-1">Checkout</h1>
                    <p className="text-sm text-slate-500">Complete your shipping and payment details</p>
                </div>

                <div className="grid lg:grid-cols-12 gap-8 items-start">
                    {/* Main Form Area */}
                    <div className="lg:col-span-8 min-w-0">
                        <Card className="border border-slate-200 shadow-sm rounded-xl overflow-hidden bg-white">
                            <CardHeader className="bg-white border-b border-slate-200 px-6 py-4">
                                <div className="flex items-center gap-2.5">
                                    <Package className="h-4 w-4 text-slate-500"/>
                                    <div>
                                        <CardTitle className="text-base font-semibold text-slate-900">
                                            Shipping Information
                                        </CardTitle>
                                        <CardDescription className="text-xs text-slate-500 mt-0.5">
                                            Where should we send your items?
                                        </CardDescription>
                                    </div>
                                </div>
                            </CardHeader>

                            <CardContent className="p-6">
                                <form
                                    id="checkout-form"
                                    className="space-y-6"
                                    onSubmit={handleSubmit((data) =>
                                        checkoutMutation.mutate({
                                            ...data,
                                            deliveryLat: deliveryCoords?.lat ?? null,
                                            deliveryLng: deliveryCoords?.lng ?? null,
                                        })
                                    )}
                                >
                                    <InputError errors={errors} field={GLOBAL_ERROR}/>

                                    <div className="grid md:grid-cols-2 gap-5">
                                        <InputReadOnly label="Full Name" value={text(user?.name, "-")}/>

                                        <FormField
                                            label="Phone Number"
                                            field="phone"
                                            errors={errors}
                                            required
                                        >
                                            <Input
                                                id="phone"
                                                type="tel"
                                                placeholder="01700000000"
                                                aria-invalid={Boolean(errors.phone)}
                                                className="h-10"
                                                {...register("phone")}
                                            />
                                        </FormField>
                                    </div>

                                    <FormField
                                        label="Street Address"
                                        field="address"
                                        errors={errors}
                                        required
                                    >
                                        <Input
                                            id="address"
                                            placeholder="House 12, Road 5, Dhanmondi, Dhaka"
                                            aria-invalid={Boolean(errors.address)}
                                            className="h-10"
                                            {...register("address")}
                                        />
                                    </FormField>

                                    <FormField
                                        label="Pin Exact Delivery Location (Optional)"
                                        field="deliveryLat"
                                        errors={errors}
                                    >
                                        <LocationPickerMap
                                            value={deliveryCoords}
                                            onChange={(coords) => {
                                                setDeliveryCoords(coords);
                                                if (!coords) {
                                                    setSuggestedAddress("");
                                                }
                                            }}
                                            onAddressSuggested={(suggested) => {
                                                const normalized = suggested ? suggested.slice(0, 500).trim() : "";
                                                if (!normalized) return;
                                                setSuggestedAddress(normalized);
                                                const currentAddress = (getValues("address") || "").trim();
                                                if (!currentAddress || currentAddress === lastAutoFilledAddressRef.current) {
                                                    setValue("address", normalized, {shouldValidate: true, shouldDirty: true});
                                                    lastAutoFilledAddressRef.current = normalized;
                                                }
                                            }}
                                        />
                                        {deliveryCoords && suggestedAddress && (watchedAddress || "").trim() !== suggestedAddress && (
                                            <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2 text-xs text-slate-700">
                                                <span className="truncate">
                                                    Pin address: <span className="font-medium text-slate-900">{suggestedAddress}</span>
                                                </span>
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="sm"
                                                    className="h-7 shrink-0 px-2.5 text-xs font-medium text-blue-700 hover:bg-blue-100 hover:text-blue-800"
                                                    onClick={() => {
                                                        setValue("address", suggestedAddress, {shouldValidate: true, shouldDirty: true});
                                                        lastAutoFilledAddressRef.current = suggestedAddress;
                                                    }}
                                                >
                                                    Use This Address
                                                </Button>
                                            </div>
                                        )}
                                    </FormField>

                                    <FormField
                                        label="Payment Method"
                                        field="paymentMethod"
                                        errors={errors}
                                        required
                                    >
                                        <Controller
                                            name="paymentMethod"
                                            control={control}
                                            render={({field}) => (
                                                <div role="radiogroup" aria-label="Payment Method" className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                    {Object.entries(PAYMENT_METHOD).map(([key, label]) => {
                                                        const isSelected = field.value === label;
                                                        return (
                                                            <button
                                                                key={key}
                                                                type="button"
                                                                role="radio"
                                                                aria-checked={isSelected}
                                                                onClick={() => field.onChange(label)}
                                                                className={cn(
                                                                    "relative flex items-center gap-3 p-3.5 rounded-lg border text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/20",
                                                                    isSelected
                                                                        ? "border-blue-600 bg-blue-50/50"
                                                                        : "border-slate-200 bg-white hover:border-slate-300"
                                                                )}
                                                            >
                                                                <div
                                                                    className={cn(
                                                                        "w-4 h-4 rounded-full border flex items-center justify-center shrink-0",
                                                                        isSelected
                                                                            ? "border-blue-600 bg-blue-600"
                                                                            : "border-slate-300"
                                                                    )}
                                                                >
                                                                    {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white"/>}
                                                                </div>
                                                                <div>
                                                                    <p className="text-sm font-medium text-slate-900">{label}</p>
                                                                    <p className="text-xs text-slate-500">
                                                                        {label === PAYMENT_METHOD.CASH_ON_DELIVERY
                                                                            ? "Pay when you receive"
                                                                            : "Instant processing"}
                                                                    </p>
                                                                </div>
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            )}
                                        />
                                    </FormField>
                                </form>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Order Summary Sidebar */}
                    <div className="lg:col-span-4 min-w-0">
                        <Card className="border border-slate-200 shadow-sm rounded-xl overflow-hidden bg-white lg:sticky lg:top-20">
                            <CardHeader className="bg-white border-b border-slate-200 px-6 py-4">
                                <CardTitle className="text-base font-semibold text-slate-900">
                                    Order Summary
                                </CardTitle>
                                <CardDescription className="text-xs text-slate-500 mt-0.5">
                                    Review your items before placing the order
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="p-6 space-y-5">
                                <div className="max-h-[280px] overflow-y-auto pr-1 space-y-3">
                                    {cart.map((item) => (
                                        <div
                                            key={item.productId}
                                            className="flex items-center gap-3 p-2.5 rounded-lg bg-slate-50 border border-slate-200"
                                        >
                                            <div className="w-12 h-12 rounded-md overflow-hidden flex-shrink-0 bg-white border border-slate-200">
                                                <img
                                                    src={img(item.image || item.images?.[0])}
                                                    alt={alt(item.name)}
                                                    className="w-full h-full object-cover"
                                                />
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <h4 className="text-sm font-medium text-slate-900 truncate">{item.name}</h4>
                                                <p className="text-xs text-slate-500">
                                                    Qty: {item.quantity}
                                                </p>
                                            </div>
                                            <div className="text-right">
                                                <p className="text-sm font-medium text-slate-900">{price(item.price * item.quantity)}</p>
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                <Separator className="opacity-60"/>

                                <div className="space-y-3">
                                    <div className="flex justify-between items-center text-sm">
                                        <span className="text-slate-500">Subtotal</span>
                                        <span className="text-slate-900 font-medium">{price(cartTotal)}</span>
                                    </div>
                                    <div className="flex justify-between items-center text-sm text-emerald-700">
                                        <span>Shipping</span>
                                        <span className="font-medium">Free</span>
                                    </div>
                                    <Separator className="opacity-60"/>
                                    <div className="flex justify-between items-center pt-1">
                                        <span className="text-base font-medium text-slate-900">Order Total</span>
                                        <span className="text-2xl font-semibold text-slate-900">
                                            {price(cartTotal)}
                                        </span>
                                    </div>
                                </div>

                                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center gap-3">
                                    <Clock className="h-4 w-4 text-blue-600 shrink-0"/>
                                    <div>
                                        <p className="text-xs text-slate-500">Estimated Delivery</p>
                                        <p className="text-sm font-medium text-slate-900">3-5 Business Days</p>
                                    </div>
                                </div>

                                {checkoutMutation.isPending ? (
                                    <ButtonLoading className="w-full h-10"/>
                                ) : (
                                    <Button
                                        type="submit"
                                        form="checkout-form"
                                        className="w-full h-10"
                                    >
                                        Place Order Now
                                        <ChevronRight className="h-4 w-4 ml-1.5"/>
                                    </Button>
                                )}

                                <div className="flex items-center justify-center gap-2 pt-1 text-xs text-slate-500">
                                    <ShieldCheck className="h-4 w-4 text-emerald-600"/>
                                    <span>Encrypted &amp; Secure Transaction</span>
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </div>
        </div>
    );
}
