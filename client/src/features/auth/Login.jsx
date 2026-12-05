import {useState} from "react";
import {useLocation, Link} from "react-router-dom";
import {useGoogleLogin} from "@react-oauth/google";
import {FcGoogle} from "react-icons/fc";
import {EyeOff, Eye} from "lucide-react";
import {useForm} from "react-hook-form";
import {zodResolver} from "@hookform/resolvers/zod";
import {z} from "zod";

import {Button} from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import {Input} from "@/components/ui/input";
import {Label} from "@/components/ui/label";
import {ButtonLoading} from "@/components/common/ButtonLoading";
import {GLOBAL_ERROR, handleErrors} from "@/utils/ErrorUtils";
import InputError from "@/components/common/InputError.jsx";
import FormField from "@/components/common/FormField";
import AuthShowcasePanel from "./components/AuthShowcasePanel";
import {useAuthMutations} from "./hooks/useAuth";

const LoginSchema = z.object({
    email: z
        .string()
        .min(1, "Email is required")
        .max(31, "Email must be shorter than 31 characters")
        .email("Please enter a valid email address"),
    password: z
        .string()
        .min(8, "Password must be at least 8 characters long")
        .max(15, "Password must be shorter than 15 characters"),
});

const Login = () => {
    const location = useLocation();
    const requestedPath = location.state?.from?.pathname || "/";

    const {
        register,
        handleSubmit,
        setError,
        reset,
        formState: {errors},
    } = useForm({
        resolver: zodResolver(LoginSchema),
    });

    const [showPassword, setShowPassword] = useState(false);

    const {loginMutation, googleLoginMutation} = useAuthMutations({
        setError,
        onReset: reset,
        redirectTo: requestedPath,
    });

    const handleGoogleAuth = useGoogleLogin({
        onSuccess: (tokenResponse) => {
            googleLoginMutation.mutate(tokenResponse.access_token);
        },
        onError: (error) => {
            handleErrors(error, setError);
        },
    });

    const isSubmitting = loginMutation.isPending || googleLoginMutation.isPending;

    return (
        <div className="flex min-h-[calc(100vh-4rem)] bg-slate-50">
            <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
                <div className="w-full max-w-[440px]">
                    <Card className="border border-slate-200 shadow-sm rounded-xl overflow-hidden bg-white">
                        <form onSubmit={handleSubmit((data) => loginMutation.mutate(data))}>
                            <CardHeader>
                                <CardTitle className="text-2xl font-semibold text-slate-900 pb-0.5">Login</CardTitle>
                                <CardDescription className="text-sm text-slate-500">
                                    Please enter your details to sign in to your account
                                </CardDescription>
                            </CardHeader>

                            <CardContent className="space-y-4">
                                <InputError errors={errors} field={GLOBAL_ERROR}/>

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

                                <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <Label htmlFor="password" className="text-xs font-medium text-slate-700">
                                            Password
                                        </Label>
                                        <Link to="/auth/forget-password" className="text-xs font-medium text-blue-600 hover:text-blue-700">
                                            Forgot password?
                                        </Link>
                                    </div>
                                    <div className="relative">
                                        <Input
                                            id="password"
                                            type={showPassword ? "text" : "password"}
                                            placeholder="••••••••"
                                            className="h-10 rounded-lg border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 pr-10"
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
                                    <InputError errors={errors} field="password"/>
                                </div>
                            </CardContent>

                            <CardFooter className="flex flex-col gap-3.5 pt-2">
                                {isSubmitting ? (
                                    <ButtonLoading className="w-full h-10 rounded-lg bg-blue-600"/>
                                ) : (
                                    <Button
                                        type="submit"
                                        className="w-full h-10 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium transition-colors"
                                        disabled={isSubmitting}
                                    >
                                        Sign In
                                    </Button>
                                )}

                                <div className="relative w-full py-2">
                                    <div className="absolute inset-0 flex items-center">
                                        <span className="w-full border-t border-slate-200"/>
                                    </div>
                                    <div className="relative flex justify-center text-xs">
                                        <span className="bg-white px-3 text-slate-400 font-medium">
                                            or continue with
                                        </span>
                                    </div>
                                </div>

                                <Button
                                    type="button"
                                    onClick={handleGoogleAuth}
                                    className="w-full h-10 rounded-lg border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium transition-colors"
                                    variant="outline"
                                    disabled={isSubmitting}
                                >
                                    <FcGoogle className="text-lg mr-2"/>
                                    Google Account
                                </Button>
                            </CardFooter>
                        </form>
                    </Card>

                    <p className="mt-6 text-center text-sm text-slate-600">
                        Don&apos;t have an account?{" "}
                        <Link to="/auth/signup" className="text-blue-600 font-medium hover:underline">
                            Create an account
                        </Link>
                    </p>
                </div>
            </div>

            <AuthShowcasePanel/>
        </div>
    );
};

export default Login;
