import {useState} from "react";
import {Link} from "react-router-dom";
import {useForm} from "react-hook-form";
import {zodResolver} from "@hookform/resolvers/zod";
import {z} from "zod";
import {EyeOff, Eye} from "lucide-react";

import {Button} from "@/components/ui/button.jsx";
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "@/components/ui/card.jsx";
import {Input} from "@/components/ui/input.jsx";
import {ButtonLoading} from "@/components/common/ButtonLoading";
import {GLOBAL_ERROR} from "@/utils/ErrorUtils";
import InputError from "@/components/common/InputError.jsx";
import FormField from "@/components/common/FormField";
import AuthShowcasePanel from "./components/AuthShowcasePanel";
import {useAuthMutations} from "./hooks/useAuth";

const SignupSchema = z.object({
    name: z
        .string()
        .min(2, "Name must be at least 2 characters")
        .max(31, "Name must be shorter than 31 characters"),
    email: z
        .string()
        .min(1, "Email is required")
        .max(31, "Email must be shorter than 31 characters")
        .email("Please enter a valid email address"),
    password: z
        .string()
        .min(8, "Password must be at least 8 characters long")
        .max(15, "Password must be shorter than 15 characters"),
    confirmPassword: z
        .string()
        .min(8, "Confirm Password must be at least 8 characters long")
        .max(15, "Confirm Password must be shorter than 15 characters"),
}).refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
});

const Signup = () => {
    const {
        register,
        handleSubmit,
        setError,
        reset,
        formState: {errors},
    } = useForm({
        resolver: zodResolver(SignupSchema),
    });

    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const {signupMutation} = useAuthMutations({setError, onReset: reset});

    return (
        <div className="flex min-h-[calc(100vh-4rem)] bg-slate-50">
            <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
                <div className="w-full max-w-[460px]">
                    <Card className="border border-slate-200 shadow-sm rounded-xl overflow-hidden bg-white">
                        <form onSubmit={handleSubmit((data) => signupMutation.mutate(data))}>
                            <CardHeader>
                                <CardTitle className="text-2xl font-semibold text-slate-900 pb-0.5">Create Account</CardTitle>
                                <CardDescription className="text-sm text-slate-500">
                                    Join to browse products, place orders, and track deliveries
                                </CardDescription>
                            </CardHeader>

                            <CardContent className="space-y-4">
                                <InputError errors={errors} field={GLOBAL_ERROR}/>

                                <FormField
                                    label="Full Name"
                                    field="name"
                                    errors={errors}
                                    required
                                    labelClassName="text-xs font-medium text-slate-700"
                                >
                                    <Input
                                        id="name"
                                        type="text"
                                        placeholder="Jane Doe"
                                        className="h-10 rounded-lg border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                        {...register("name")}
                                        required
                                    />
                                </FormField>

                                <FormField
                                    label="Email Address"
                                    field="email"
                                    errors={errors}
                                    required
                                    labelClassName="text-xs font-medium text-slate-700"
                                >
                                    <Input
                                        id="email"
                                        type="email"
                                        placeholder="name@example.com"
                                        className="h-10 rounded-lg border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                        {...register("email")}
                                        required
                                    />
                                </FormField>

                                <FormField
                                    label="Password"
                                    field="password"
                                    errors={errors}
                                    required
                                    helperText="8–15 characters"
                                    labelClassName="text-xs font-medium text-slate-700"
                                >
                                    <div className="relative">
                                        <Input
                                            id="password"
                                            type={showPassword ? "text" : "password"}
                                            placeholder="••••••••"
                                            className="h-10 rounded-lg border-slate-200 pr-10 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                            {...register("password")}
                                            required
                                        />
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            aria-label={showPassword ? "Hide password" : "Show password"}
                                            className="absolute right-1 top-1 h-8 w-8 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                                            onClick={() => setShowPassword((prev) => !prev)}
                                        >
                                            {showPassword ? <Eye className="h-4 w-4"/> : <EyeOff className="h-4 w-4"/>}
                                        </Button>
                                    </div>
                                </FormField>

                                <FormField
                                    label="Confirm Password"
                                    field="confirmPassword"
                                    errors={errors}
                                    required
                                    labelClassName="text-xs font-medium text-slate-700"
                                >
                                    <div className="relative">
                                        <Input
                                            id="confirmPassword"
                                            type={showConfirmPassword ? "text" : "password"}
                                            placeholder="••••••••"
                                            className="h-10 rounded-lg border-slate-200 pr-10 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                            {...register("confirmPassword")}
                                            required
                                        />
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                                            className="absolute right-1 top-1 h-8 w-8 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                                            onClick={() => setShowConfirmPassword((prev) => !prev)}
                                        >
                                            {showConfirmPassword ? <Eye className="h-4 w-4"/> : <EyeOff className="h-4 w-4"/>}
                                        </Button>
                                    </div>
                                </FormField>
                            </CardContent>

                            <CardFooter className="flex flex-col gap-3.5 pt-2">
                                {signupMutation.isPending ? (
                                    <ButtonLoading className="w-full h-10 rounded-lg bg-blue-600"/>
                                ) : (
                                    <Button
                                        type="submit"
                                        className="w-full h-10 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium transition-colors"
                                    >
                                        Create Account
                                    </Button>
                                )}
                            </CardFooter>
                        </form>
                    </Card>

                    <p className="mt-6 text-center text-sm text-slate-600">
                        Already have an account?{" "}
                        <Link to="/auth/login" className="text-blue-600 font-medium hover:underline">
                            Sign in
                        </Link>
                    </p>
                </div>
            </div>

            <AuthShowcasePanel
                badge="Fast Onboarding"
                title="Create your free account in seconds"
                subtitle="Save your wishlist, check out with Cash on Delivery or bKash, and chat with support anytime."
            />
        </div>
    );
};

export default Signup;
