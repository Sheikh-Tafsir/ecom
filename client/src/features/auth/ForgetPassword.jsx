import {Link} from "react-router-dom";
import {useForm} from "react-hook-form";
import z from "zod";
import {zodResolver} from "@hookform/resolvers/zod";
import {KeyRound} from "lucide-react";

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
import {GLOBAL_ERROR} from "@/utils/ErrorUtils";
import FormField from "@/components/common/FormField";
import InputError from "@/components/common/InputError";
import AuthShowcasePanel from "./components/AuthShowcasePanel";
import {useAuthMutations} from "./hooks/useAuth";

const ForgetPasswordSchema = z.object({
    email: z
        .string()
        .min(1, "Email is required")
        .max(31, "Email must be shorter than 31 characters")
        .email("Please enter a valid email address"),
});

const ForgetPassword = () => {
    const {
        register,
        handleSubmit,
        setError,
        reset,
        formState: {errors},
    } = useForm({
        resolver: zodResolver(ForgetPasswordSchema),
    });

    const {forgetPasswordMutation} = useAuthMutations({
        setError,
        onReset: reset,
    });

    return (
        <div className="flex min-h-[calc(100vh-4rem)] bg-slate-50">
            <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
                <div className="w-full max-w-[440px]">
                    <Card className="border border-slate-200 shadow-sm rounded-xl overflow-hidden bg-white">
                        <form onSubmit={handleSubmit((data) => forgetPasswordMutation.mutate(data))}>
                            <CardHeader>
                                <div className="w-10 h-10 rounded-lg bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center mb-2">
                                    <KeyRound className="w-5 h-5"/>
                                </div>
                                <CardTitle className="text-xl font-semibold text-slate-900">Forgot Password</CardTitle>
                                <CardDescription className="text-sm text-slate-500">
                                    Enter your registered email and we&apos;ll send you a 6-digit reset code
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
                            </CardContent>

                            <CardFooter className="flex flex-col gap-3.5 pt-2">
                                {forgetPasswordMutation.isPending ? (
                                    <ButtonLoading className="w-full h-10 rounded-lg bg-blue-600"/>
                                ) : (
                                    <Button
                                        type="submit"
                                        className="w-full h-10 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium transition-colors"
                                    >
                                        Send Reset Code
                                    </Button>
                                )}

                                <p className="text-center text-sm text-slate-600">
                                    Remembered your password?{" "}
                                    <Link to="/auth/login" className="text-blue-600 font-medium hover:underline">
                                        Back to login
                                    </Link>
                                </p>
                            </CardFooter>
                        </form>
                    </Card>
                </div>
            </div>

            <AuthShowcasePanel
                badge="Account Recovery"
                title="Recover access safely"
                subtitle="We use short-lived one-time verification codes so only you can reset your password."
            />
        </div>
    );
};

export default ForgetPassword;
