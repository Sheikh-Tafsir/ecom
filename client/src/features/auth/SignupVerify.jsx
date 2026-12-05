import {Link, useLocation} from "react-router-dom";
import {Controller, useForm} from "react-hook-form";
import z from "zod";
import {zodResolver} from "@hookform/resolvers/zod";
import {MailCheck} from "lucide-react";

import {Button} from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import {InputOTP, InputOTPGroup, InputOTPSlot} from "@/components/ui/input-otp";
import {ButtonLoading} from "@/components/common/ButtonLoading";
import {GLOBAL_ERROR} from "@/utils/ErrorUtils";
import FormField from "@/components/common/FormField";
import InputError from "@/components/common/InputError";
import AuthShowcasePanel from "./components/AuthShowcasePanel";
import {useAuthMutations} from "./hooks/useAuth";

const SignupVerifySchema = z.object({
    otp: z.string().length(6, "Verification code must be 6 digits"),
});

const SignupVerify = () => {
    const location = useLocation();
    const email = new URLSearchParams(location.search).get("email");

    const {
        control,
        handleSubmit,
        setError,
        reset,
        formState: {errors},
    } = useForm({
        resolver: zodResolver(SignupVerifySchema),
        defaultValues: {otp: ""},
    });

    const {verifySignupMutation, resendSignupOtpMutation} = useAuthMutations({
        setError,
        onReset: reset,
    });

    const onSubmit = (data) => {
        verifySignupMutation.mutate({otp: data.otp, email});
    };

    return (
        <div className="flex min-h-[calc(100vh-4rem)] bg-slate-50">
            <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
                <div className="w-full max-w-[440px]">
                    <Card className="border border-slate-200 shadow-sm rounded-xl overflow-hidden bg-white">
                        <form onSubmit={handleSubmit(onSubmit)}>
                            <CardHeader>
                                <div className="w-10 h-10 rounded-lg bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center mb-2">
                                    <MailCheck className="w-5 h-5"/>
                                </div>
                                <CardTitle className="text-xl font-semibold text-slate-900">Verify Your Email</CardTitle>
                                <CardDescription className="text-sm text-slate-500">
                                    {email
                                        ? `Enter the 6-digit verification code sent to ${email}`
                                        : "Enter the 6-digit verification code sent to your inbox"}
                                </CardDescription>
                            </CardHeader>

                            <CardContent className="space-y-5">
                                <InputError errors={errors} field={GLOBAL_ERROR}/>

                                {!email ? (
                                    <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
                                        Email address is missing from the link. Please{" "}
                                        <Link to="/auth/signup" className="font-medium underline">
                                            start signup again
                                        </Link>
                                        .
                                    </div>
                                ) : (
                                    <FormField
                                        label="Verification Code"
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
                                )}
                            </CardContent>

                            <CardFooter className="flex flex-col gap-3 pt-2">
                                {verifySignupMutation.isPending ? (
                                    <ButtonLoading className="w-full h-10 rounded-lg bg-blue-600"/>
                                ) : (
                                    <Button
                                        type="submit"
                                        disabled={!email || resendSignupOtpMutation.isPending}
                                        className="w-full h-10 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium transition-colors"
                                    >
                                        Verify &amp; Continue
                                    </Button>
                                )}

                                {resendSignupOtpMutation.isPending ? (
                                    <ButtonLoading className="w-full h-10 rounded-lg"/>
                                ) : (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        disabled={!email || verifySignupMutation.isPending}
                                        className="w-full h-10 rounded-lg border-slate-200 text-slate-700 font-medium"
                                        onClick={() => resendSignupOtpMutation.mutate(email)}
                                    >
                                        Resend Verification Code
                                    </Button>
                                )}
                            </CardFooter>
                        </form>
                    </Card>
                </div>
            </div>

            <AuthShowcasePanel
                badge="Email Verification"
                title="Almost there"
                subtitle="Confirming your email keeps your orders, notifications, and messages protected."
            />
        </div>
    );
};

export default SignupVerify;
