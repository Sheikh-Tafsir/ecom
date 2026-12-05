import {useState} from "react";
import {useNavigate} from "react-router-dom";
import {useForm} from "react-hook-form";
import {zodResolver} from "@hookform/resolvers/zod";
import {z} from "zod";
import {Eye, EyeOff, KeyRound} from "lucide-react";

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
import {BackButton} from "@/components/common/BackButton";
import {ButtonLoading} from "@/components/common/ButtonLoading";
import FormField from "@/components/common/FormField";
import InputError from "@/components/common/InputError";
import {GLOBAL_ERROR} from "@/utils/ErrorUtils";
import {useChangePassword} from "./hooks/useProfile";

const ChangePasswordSchema = z.object({
    currentPassword: z
        .string()
        .min(8, "Password must be at least 8 characters long")
        .max(15, "Password must be shorter than 15 characters"),
    newPassword: z
        .string()
        .min(8, "Password must be at least 8 characters long")
        .max(15, "Password must be shorter than 15 characters"),
    confirmNewPassword: z
        .string()
        .min(8, "Confirm password must be at least 8 characters long")
        .max(15, "Confirm password must be shorter than 15 characters"),
}).refine((data) => data.newPassword === data.confirmNewPassword, {
    message: "Passwords do not match",
    path: ["confirmNewPassword"],
});

const ChangePassword = () => {
    const navigate = useNavigate();
    const [showCurrent, setShowCurrent] = useState(false);
    const [showNew, setShowNew] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);

    const {
        register,
        handleSubmit,
        setError,
        reset,
        formState: {errors},
    } = useForm({
        resolver: zodResolver(ChangePasswordSchema),
    });

    const changePasswordMutation = useChangePassword({
        setError,
        onSuccessReset: reset,
    });

    const onSubmit = (data) => {
        changePasswordMutation.mutate(data);
    };

    return (
        <div className="bg-slate-50 min-h-screen">
            <div className="w-full max-w-2xl mx-auto px-4 sm:px-6 pt-3 pb-8 md:pt-4 md:pb-8 space-y-4">
                <BackButton url="/profile" label="Back to Profile"/>

                <div>
                    <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight">
                        Change Password
                    </h1>
                    <p className="text-sm text-slate-500 mt-1">
                        Update your password to keep your account secure
                    </p>
                </div>

                <Card className="border border-slate-200 shadow-sm rounded-xl overflow-hidden bg-white">
                    <form onSubmit={handleSubmit(onSubmit)}>
                        <CardHeader className="bg-white border-b border-slate-200 px-6 py-4">
                            <div className="flex items-center gap-2.5">
                                <KeyRound className="w-4 h-4 text-slate-500"/>
                                <div>
                                    <CardTitle className="text-base font-semibold text-slate-900">
                                        Security Credentials
                                    </CardTitle>
                                    <CardDescription className="text-xs text-slate-500 mt-0.5">
                                        Changing your password signs out other active sessions
                                    </CardDescription>
                                </div>
                            </div>
                        </CardHeader>

                        <CardContent className="p-6 space-y-5">
                            <InputError errors={errors} field={GLOBAL_ERROR}/>

                            <FormField
                                label="Current Password"
                                field="currentPassword"
                                errors={errors}
                                required
                                labelClassName="text-xs font-medium text-slate-700"
                            >
                                <div className="relative">
                                    <Input
                                        id="currentPassword"
                                        type={showCurrent ? "text" : "password"}
                                        placeholder="Enter current password"
                                        className="h-10 rounded-lg border-slate-200 pr-10"
                                        {...register("currentPassword")}
                                    />
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        aria-label={showCurrent ? "Hide current password" : "Show current password"}
                                        className="absolute right-1 top-1 h-8 w-8 rounded-md text-slate-400 hover:text-slate-600"
                                        onClick={() => setShowCurrent((prev) => !prev)}
                                    >
                                        {showCurrent ? <Eye className="w-4 h-4"/> : <EyeOff className="w-4 h-4"/>}
                                    </Button>
                                </div>
                            </FormField>

                            <div className="grid sm:grid-cols-2 gap-5">
                                <FormField
                                    label="New Password"
                                    field="newPassword"
                                    errors={errors}
                                    required
                                    helperText="Must be between 8 and 15 characters"
                                    labelClassName="text-xs font-medium text-slate-700"
                                >
                                    <div className="relative">
                                        <Input
                                            id="newPassword"
                                            type={showNew ? "text" : "password"}
                                            placeholder="8–15 characters"
                                            className="h-10 rounded-lg border-slate-200 pr-10"
                                            {...register("newPassword")}
                                        />
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            aria-label={showNew ? "Hide new password" : "Show new password"}
                                            className="absolute right-1 top-1 h-8 w-8 rounded-md text-slate-400 hover:text-slate-600"
                                            onClick={() => setShowNew((prev) => !prev)}
                                        >
                                            {showNew ? <Eye className="w-4 h-4"/> : <EyeOff className="w-4 h-4"/>}
                                        </Button>
                                    </div>
                                </FormField>

                                <FormField
                                    label="Confirm New Password"
                                    field="confirmNewPassword"
                                    errors={errors}
                                    required
                                    labelClassName="text-xs font-medium text-slate-700"
                                >
                                    <div className="relative">
                                        <Input
                                            id="confirmNewPassword"
                                            type={showConfirm ? "text" : "password"}
                                            placeholder="Re-enter new password"
                                            className="h-10 rounded-lg border-slate-200 pr-10"
                                            {...register("confirmNewPassword")}
                                        />
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}
                                            className="absolute right-1 top-1 h-8 w-8 rounded-md text-slate-400 hover:text-slate-600"
                                            onClick={() => setShowConfirm((prev) => !prev)}
                                        >
                                            {showConfirm ? <Eye className="w-4 h-4"/> : <EyeOff className="w-4 h-4"/>}
                                        </Button>
                                    </div>
                                </FormField>
                            </div>
                        </CardContent>

                        <CardFooter className="bg-slate-50 border-t border-slate-200 px-6 py-4 flex justify-end gap-3">
                            <Button
                                type="button"
                                variant="outline"
                                className="h-10 px-5 rounded-lg font-medium text-sm border-slate-200 text-slate-700 hover:bg-slate-100"
                                onClick={() => navigate("/profile")}
                            >
                                Cancel
                            </Button>
                            {changePasswordMutation.isPending ? (
                                <ButtonLoading className="h-10 px-6 rounded-lg bg-blue-600"/>
                            ) : (
                                <Button
                                    type="submit"
                                    className="h-10 px-6 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
                                >
                                    Update Password
                                </Button>
                            )}
                        </CardFooter>
                    </form>
                </Card>
            </div>
        </div>
    );
};

export default ChangePassword;
