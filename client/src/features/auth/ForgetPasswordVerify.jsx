import {useState} from "react";
import {Link, useLocation} from "react-router-dom";
import {Controller, useForm} from "react-hook-form";
import z from "zod";
import {zodResolver} from "@hookform/resolvers/zod";
import {Eye, EyeOff, ShieldAlert} from "lucide-react";

import {InputOTP, InputOTPGroup, InputOTPSlot} from "@/components/ui/input-otp";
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
import {ButtonLoading} from "@/components/common/ButtonLoading";
import InputError from "@/components/common/InputError";
import FormField from "@/components/common/FormField";
import {GLOBAL_ERROR} from "@/utils/ErrorUtils";
import AuthShowcasePanel from "./components/AuthShowcasePanel";
import {useAuthMutations} from "./hooks/useAuth";

const ForgetPasswordVerifySchema = z.object({
    otp: z.string().length(6, "Reset code must be 6 digits"),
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

const ForgetPasswordVerify = () => {
    const location = useLocation();
    const email = new URLSearchParams(location.search).get("email");

    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const {
        register,
        control,
        handleSubmit,
        setError,
        reset,
        formState: {errors},
    } = useForm({
        resolver: zodResolver(ForgetPasswordVerifySchema),
        defaultValues: {
            otp: "",
            password: "",
            confirmPassword: "",
        },
    });

    const {verifyForgetPasswordMutation, resendForgetOtpMutation} = useAuthMutations({
        setError,
        onReset: reset,
    });

    const onSubmit = (data) => {
        verifyForgetPasswordMutation.mutate({...data, email});
    };

    return (
        <div className="flex min-h-[calc(100vh-4rem)] bg-slate-50">
            <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
                <div className="w-full max-w-[440px]">
                    <Card className="border border-slate-200 shadow-sm rounded-xl overflow-hidden bg-white">
                        <form onSubmit={handleSubmit(onSubmit)}>
                            <CardHeader>
                                <div className="w-10 h-10 rounded-lg bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center mb-2">
                                    <ShieldAlert className="w-5 h-5"/>
                                </div>
                                <CardTitle className="text-xl font-semibold text-slate-900">Reset Password</CardTitle>
                                <CardDescription className="text-sm text-slate-500">
                                    {email
                                        ? `Enter the 6-digit reset code sent to ${email}`
                                        : "Enter the 6-digit reset code sent to your email"}
                                </CardDescription>
                            </CardHeader>

                            <CardContent className="space-y-4">
                                <InputError errors={errors} field={GLOBAL_ERROR}/>

                                {!email ? (
                                    <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
                                        Email address is missing from the link. Please{" "}
                                        <Link to="/auth/forget-password" className="font-medium underline">
                                            request a reset code again
                                        </Link>
                                        .
                                    </div>
                                ) : (
                                    <>
                                        <FormField
                                            label="Reset Code"
                                            field="otp"
                                            errors={errors}
                                            required
                                            labelClassName="text-xs font-medium text-slate-700"
                                        >
                                            <Controller
                                                name="otp"
                                                control={control}
                                                render={({field}) => (
                                                    <div className="flex justify-center pt-1">
                                                        <InputOTP
                                                            maxLength={6}
                                                            value={field.value}
                                                            onChange={field.onChange}
                                                        >
                                                            <InputOTPGroup>
                                                                <InputOTPSlot index={0}/>
                                                                <InputOTPSlot index={1}/>
                                                                <InputOTPSlot index={2}/>
                                                                <InputOTPSlot index={3}/>
                                                                <InputOTPSlot index={4}/>
                                                                <InputOTPSlot index={5}/>
                                                            </InputOTPGroup>
                                                        </InputOTP>
                                                    </div>
                                                )}
                                            />
                                        </FormField>

                                        <FormField
                                            label="New Password"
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
                                    </>
                                )}
                            </CardContent>

                            <CardFooter className="flex flex-col gap-3 pt-2">
                                {verifyForgetPasswordMutation.isPending ? (
                                    <ButtonLoading className="w-full h-10 rounded-lg bg-blue-600"/>
                                ) : (
                                    <Button
                                        type="submit"
                                        disabled={!email || resendForgetOtpMutation.isPending}
                                        className="w-full h-10 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium transition-colors"
                                    >
                                        Reset Password
                                    </Button>
                                )}

                                {resendForgetOtpMutation.isPending ? (
                                    <ButtonLoading className="w-full h-10 rounded-lg"/>
                                ) : (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        disabled={!email || verifyForgetPasswordMutation.isPending}
                                        className="w-full h-10 rounded-lg border-slate-200 text-slate-700 font-medium"
                                        onClick={() => resendForgetOtpMutation.mutate(email)}
                                    >
                                        Resend Reset Code
                                    </Button>
                                )}
                            </CardFooter>
                        </form>
                    </Card>
                </div>
            </div>

            <AuthShowcasePanel
                badge="Security Reset"
                title="Choose a strong new password"
                subtitle="Resetting your password automatically signs out all existing sessions across devices."
            />
        </div>
    );
};

export default ForgetPasswordVerify;
