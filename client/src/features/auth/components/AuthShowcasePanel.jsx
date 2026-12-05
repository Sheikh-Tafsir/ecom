import {ShieldCheck, ShoppingBag, Truck} from "lucide-react";
import {APP_NAME} from "@/utils/Utils";

export default function AuthShowcasePanel({
    badge = "Curated Shopping",
    title = `Welcome to ${APP_NAME}`,
    subtitle = "Discover quality products, real-time order tracking, and instant support in one seamless storefront.",
    quote = "Fast dispatch, transparent tracking, and trusted checkout on every order.",
}) {
    return (
        <div className="hidden lg:flex lg:w-[48%] xl:w-[50%] bg-slate-900 items-center justify-center p-12 border-l border-slate-800 text-white">
            <div className="w-full max-w-lg space-y-7">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-white/10 border border-white/15 text-xs font-medium text-blue-200">
                    <ShoppingBag className="w-3.5 h-3.5"/>
                    {badge}
                </div>

                <div className="space-y-3">
                    <h2 className="text-3xl font-semibold tracking-tight leading-snug">
                        {title}
                    </h2>
                    <p className="text-slate-300 text-sm leading-relaxed">
                        {subtitle}
                    </p>
                </div>

                <div className="grid grid-cols-1 gap-3.5 pt-1">
                    <div className="p-4 rounded-xl bg-white/5 border border-white/10 flex items-start gap-3.5">
                        <div className="p-2 rounded-lg bg-blue-600/25 text-blue-300 shrink-0">
                            <Truck className="w-4 h-4"/>
                        </div>
                        <div>
                            <p className="font-medium text-sm text-white">Live Delivery Tracking</p>
                            <p className="text-xs text-slate-300 mt-0.5">Follow every milestone from store approval to doorstep handoff.</p>
                        </div>
                    </div>

                    <div className="p-4 rounded-xl bg-white/5 border border-white/10 flex items-start gap-3.5">
                        <div className="p-2 rounded-lg bg-emerald-500/20 text-emerald-300 shrink-0">
                            <ShieldCheck className="w-4 h-4"/>
                        </div>
                        <div>
                            <p className="font-medium text-sm text-white">Protected Account &amp; Checkout</p>
                            <p className="text-xs text-slate-300 mt-0.5">{quote}</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
