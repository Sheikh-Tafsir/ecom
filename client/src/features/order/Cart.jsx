import { Link, useLocation, useNavigate } from "react-router-dom"
import { Minus, Plus, Trash2, ShoppingBag, ArrowRight, ShieldCheck, LogIn } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { AlertAction } from "@/components/common/AlertAction"
import { EmptyState } from "@/components/common/EmptyState"
import ImageWithSkeleton from "@/components/common/ImageWithSkeleton"
import { ALERT_TYPE } from "@/constants/app.constants"
import { useUserStore } from '@/store/useUserStore';
import { useCartStore } from "@/store/useCartStore"
import { price, num } from "@/utils/DisplayUtils";

export default function Cart() {
  const { user } = useUserStore();
  const location = useLocation();
  const navigate = useNavigate();
  const { cart, removeFromCart, updateQuantity, clearCart, getCartTotal } = useCartStore();
  const cartTotal = getCartTotal();

  if (cart.length == 0) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-6 bg-slate-50">
        <EmptyState
          icon={ShoppingBag}
          title="Your cart is empty"
          description="Looks like you haven't added anything to your cart yet. Browse our catalog to get started."
          className="max-w-md w-full py-12 px-6"
          action={
            <Button asChild className="h-10 px-6">
              <Link to="/products">Start Shopping</Link>
            </Button>
          }
        />
      </div>
    )
  }

  return (
    <div className="bg-slate-50 min-h-screen">
      <div className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 py-6 md:py-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight mb-1">Shopping Cart</h1>
            <p className="text-sm text-slate-500">You have <span className="text-slate-900 font-medium">{cart.length} {cart.length === 1 ? "item" : "items"}</span> in your cart</p>
          </div>
          <AlertAction
            type={ALERT_TYPE.DELETE}
            title="Clear shopping cart?"
            description="Remove all items currently in your cart?"
            triggerLabel="Clear Cart"
            confirmLabel="Clear Cart"
            onConfirm={clearCart}
            css="w-fit h-9 px-3.5 text-sm"
          />
        </div>

        <div className="grid lg:grid-cols-12 gap-8 items-start">
          {/* Cart Items */}
          <div className="lg:col-span-8 space-y-3">
            {cart?.map((item) => (
              <div 
                key={item.productId}
                className="bg-white rounded-xl border border-slate-200 p-4 md:p-5 shadow-sm"
              >
                <div className="flex flex-col sm:flex-row items-center gap-5">
                  <ImageWithSkeleton
                    src={item.image || item.images?.[0]}
                    alt={item.name}
                    width={200}
                    containerClassName="relative w-24 h-24 flex-shrink-0 rounded-lg bg-slate-50 border border-slate-200"
                    className="w-full h-full object-cover"
                  />

                  <div className="flex-1 min-w-0 w-full text-center sm:text-left">
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-2 mb-1">
                      <Link to={`/products/${item.productId}`} className="block min-w-0">
                        <h3 className="text-base font-medium text-slate-900 hover:text-blue-600 transition-colors truncate">
                          {item.name}
                        </h3>
                      </Link>
                      <p className="text-base font-semibold text-slate-900">{price(item.price)}</p>
                    </div>
                    
                    <p className="text-xs text-slate-500 mb-3">
                      {item.category?.name || "Product"}
                    </p>

                    <div className="flex items-center justify-center sm:justify-start gap-4">
                      <div className="flex items-center gap-1 bg-slate-50 p-1 rounded-lg border border-slate-200">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 rounded-md hover:bg-white"
                          onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                          disabled={item.quantity <= 1}
                        >
                          <Minus className="h-3 w-3" />
                        </Button>
                        <span className="w-8 text-center font-medium text-sm text-slate-800">{item.quantity}</span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 rounded-md hover:bg-white"
                          onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                          disabled={item.quantity >= num(item.stock)}
                        >
                          <Plus className="h-3 w-3" />
                        </Button>
                      </div>

                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Remove ${item.name} from cart`}
                        onClick={() => removeFromCart(item.productId)}
                        className="text-slate-400 hover:text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Order Summary */}
          <div className="lg:col-span-4">
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm lg:sticky lg:top-20">
              <h2 className="text-base font-semibold text-slate-900 mb-5">Order Summary</h2>
              
              <div className="space-y-3 mb-6">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-500">Subtotal ({cart.reduce((sum, item) => sum + item.quantity, 0)} items)</span>
                  <span className="text-slate-900 font-medium">{price(cartTotal)}</span>
                </div>

                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-500">Shipping</span>
                  <span className="text-emerald-700 font-medium">Free</span>
                </div>

                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-500">Tax Estimate</span>
                  <span className="text-slate-900 font-medium">{price(0)}</span>
                </div>

                <Separator className="opacity-60" />

                <div className="flex justify-between items-center pt-1">
                  <span className="text-base font-medium text-slate-900">Total</span>
                  <span className="text-xl font-semibold text-slate-900">{price(cartTotal)}</span>
                </div>
              </div>

              {user?.id ? (
                <Button
                  type="button"
                  onClick={() => navigate("/orders/create")}
                  className="w-full h-10 mb-3"
                >
                  Checkout Now
                  <ArrowRight className="h-4 w-4 ml-1.5" />
                </Button>
              ) : (
                <Button
                  type="button"
                  onClick={() => navigate("/auth/login", { state: { from: location } })}
                  className="w-full h-10 mb-3"
                >
                  <LogIn className="h-4 w-4 mr-1.5" />
                  Login to Checkout
                </Button>
              )}
              
              <div className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-500">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                <span>Secure Checkout</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
