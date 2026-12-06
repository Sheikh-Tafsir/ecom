import {useEffect, useState} from "react";
import {Link, useLocation, useNavigate} from "react-router-dom";
import {KeyRound, Lock, Pencil} from "lucide-react";
import {useForm} from "react-hook-form";
import {zodResolver} from "@hookform/resolvers/zod";
import {useQuery, useMutation, useQueryClient} from "@tanstack/react-query";
import {z} from "zod";

import {Button} from "@/components/ui/button.jsx";
import {Card, CardContent, CardFooter, CardHeader, CardTitle} from "@/components/ui/card.jsx";
import {Input} from "@/components/ui/input.jsx";
import {Label} from "@/components/ui/label.jsx";

import {AuthenticatedAxios} from "@/services/http/Axios";
import {AlertAction} from "@/components/common/AlertAction";
import {ButtonLoading} from "@/components/common/ButtonLoading";
import ImageInput from "@/components/common/ImageInput";
import FormCardSkeleton from "@/components/common/FormCardSkeleton";
import StatusBadge from "@/components/common/StatusBadge";
import FormField from "@/components/common/FormField";

import {text} from "@/utils/DisplayUtils";
import {useUserStore} from "@/store/useUserStore";
import {GLOBAL_ERROR, handleErrors} from "@/utils/ErrorUtils";
import {TOAST_TYPE, ALERT_TYPE} from "@/constants/app.constants";
import InputError from "@/components/common/InputError.jsx";
import {toastify} from "@/common/toastify.js";
import {cn} from "@/lib/utils";
import {compressImage} from "@/utils/ImageUtils";

import {useUploadProgress} from "@/hooks/useUploadProgress";
import UploadProgress from "@/components/common/UploadProgress";
import {queryKeys} from "@/services/reactQuery/queryKeys";

const ProfileSchema = z.object({
    name: z.string()
        .min(2, "Name is required")
        .max(31, "Name must be shorter than 31 characters"),
    image: z.any().optional(),
});

const fetchProfile = async () => {
    const response = await AuthenticatedAxios.get("/profile");
    return response.data.data;
}

const updateProfile = async (formData, onUploadProgress) => {
    const response = await AuthenticatedAxios.put("/profile", formData, {
        headers: {'Content-Type': 'multipart/form-data'},
        timeout: 8000,
        onUploadProgress,
    });

    return response.data.data;
}

const deleteProfileAccount = async () => {
    await AuthenticatedAxios.delete("/profile");
}

const Profile = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const queryClient = useQueryClient();

    const isEditable = location.pathname.endsWith("/edit");

    const {login, logout} = useUserStore();

    const [existingImage, setExistingImage] = useState();
    const [newImage, setNewImage] = useState();

    const {progress, onUploadProgress, resetProgress} = useUploadProgress();

    const {
        register,
        handleSubmit,
        watch,
        reset,
        setError,
        formState: {errors},
    } = useForm({
        resolver: zodResolver(ProfileSchema),
        defaultValues: { name: "", email: "", roles: "" },
    });

    const {
        data: profile,
        isPending,
        isFetching,
        isError
    } = useQuery({
        queryKey: queryKeys.profile.all,
        queryFn: fetchProfile
    });

    useEffect(() => {
        if (profile) {
            reset(profile);
            setExistingImage(profile.image)
        }
    }, [profile, reset]);

    const saveProfileMutation = useMutation({
        mutationFn: async (data) => {
            resetProgress();
            const formData = new FormData();

            Object.entries(data).forEach(([key, value]) => {
                if (key == "image") return;

                if (Array.isArray(value)) {
                    value.forEach((item) => formData.append(key, item));
                } else {
                    formData.append(key, value ?? "");
                }
            });

            if (newImage instanceof File) {
                const compressedImage = await compressImage(newImage);
                formData.append("image", compressedImage);
            }

            return await updateProfile(formData, onUploadProgress);
        },
        onSuccess: async (user) => {
            login(user.accessToken);
            reset(user);
            await queryClient.invalidateQueries({queryKey: queryKeys.profile.all});
            toastify(TOAST_TYPE.SUCCESS, "Profile updated successfully")

            navigate("/profile");
        },
        onError: (error) => {
            toastify(TOAST_TYPE.ERROR, "Failed to update profile")
            handleErrors(error, setError);
        },
    });

    const onSubmit = async (data) => {
        await saveProfileMutation.mutateAsync(data);
    };

    const deleteProfile = useMutation({
        mutationFn: deleteProfileAccount,

        onSuccess: async () => {
            toastify(TOAST_TYPE.SUCCESS, "Account deleted successfully")

            await logout();

            queryClient.clear();

            setTimeout(() => {
                navigate("/auth/login");
            }, 500);
        },

        onError: (error) => {
            handleErrors(error, setError);
        },
    });

    const handleNavigateToEdit = () => {
        navigate("edit");
    };

    useEffect(() => {
        if (isError) {
            toastify(TOAST_TYPE.ERROR, "Could not load profile")
        }
    }, [isError, errors])

    if (isPending && !profile) {
        return <FormCardSkeleton showAvatar fields={3} maxWidthClass="max-w-4xl"/>;
    }

    return (
        <div className="bg-slate-50 min-h-screen">
            <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8">
                <div className="mb-6">
                    <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight mb-1">Account Settings</h1>
                    <p className="text-sm text-slate-500">Manage your personal information and security preferences</p>
                </div>

                <Card className={cn("border border-slate-200 shadow-sm rounded-xl overflow-hidden bg-white transition-opacity", isFetching && "opacity-75")}>
                    <form onSubmit={handleSubmit(onSubmit)}>
                        <CardHeader className="bg-white border-b border-slate-200 p-6">
                            <div className="flex flex-col md:flex-row items-center gap-6">
                                <ImageInput
                                    existingImage={existingImage}
                                    onExistingImageChange={setExistingImage}
                                    onImageChange={setNewImage}
                                    errors={errors}
                                    setError={setError}
                                    disabled={!isEditable}
                                />
                                <div className="text-center md:text-left space-y-1.5">
                                    <CardTitle className="text-xl font-semibold text-slate-900 tracking-tight">
                                        {profile?.name || "Your Profile"}
                                    </CardTitle>
                                    <div className="flex flex-wrap justify-center md:justify-start gap-2">
                                        <StatusBadge variant="blueSoft">
                                            {profile?.roles?.[0] || "User"}
                                        </StatusBadge>
                                        <StatusBadge variant="slate" className="flex items-center gap-1.5">
                                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"/>
                                            Active Account
                                        </StatusBadge>
                                    </div>
                                </div>
                            </div>
                        </CardHeader>

                        <CardContent className="p-6">
                            <fieldset disabled={!isEditable} className="grid md:grid-cols-2 gap-8 min-w-0">
                                <div className="space-y-4">
                                    <h3 className="text-sm font-semibold text-slate-900 border-b border-slate-100 pb-2">
                                        Personal Details
                                    </h3>

                                    <div className="space-y-4">
                                        <InputError errors={errors} field={GLOBAL_ERROR}/>

                                        <FormField label="Full Name" field="name" errors={errors} labelClassName="text-xs font-medium text-slate-700">
                                            <Input
                                                {...register("name")}
                                                placeholder="Md Rafiquddin"
                                                className={cn(
                                                    "h-10 rounded-lg",
                                                    isEditable ? "border-slate-200" : "bg-slate-50 border-slate-200 cursor-not-allowed text-slate-600"
                                                )}
                                            />
                                        </FormField>

                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-medium text-slate-600">Email Address</Label>
                                            <div className="h-10 rounded-lg bg-slate-50 border border-slate-200 px-3.5 flex items-center text-slate-600 text-sm min-w-0">
                                                <span className="truncate">{text(watch("email"), "")}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-4">
                                    <h3 className="text-sm font-semibold text-slate-900 border-b border-slate-100 pb-2">
                                        Account Access
                                    </h3>

                                    <div className="space-y-4">
                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-medium text-slate-600">Current Role</Label>
                                            <div className="h-10 rounded-lg bg-slate-50 border border-slate-200 px-3.5 flex items-center text-slate-700 text-sm min-w-0">
                                                <span className="truncate">{Array.isArray(watch("roles")) ? watch("roles").join(", ") : text(watch("roles"), "Standard User")}</span>
                                            </div>
                                        </div>

                                        <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                                            <h4 className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                                                <Lock className="w-3.5 h-3.5 text-slate-500"/>
                                                Account Security
                                            </h4>
                                            <p className="text-xs text-slate-600 leading-relaxed">
                                                Keep your credentials private and update your password periodically to protect account access.
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </fieldset>
                        </CardContent>

                        <CardFooter className="bg-slate-50 border-t border-slate-200 px-6 py-4 flex flex-col gap-4">
                            <UploadProgress progress={progress}/>

                            <div className="w-full flex flex-col sm:flex-row items-center justify-end gap-3">
                                {saveProfileMutation.isPending ? (
                                    <ButtonLoading className="h-10 px-6 rounded-lg bg-blue-600"/>
                                ) : !isEditable ? (
                                    <>
                                        <AlertAction
                                            onConfirm={() => deleteProfile.mutate()}
                                            type={ALERT_TYPE.DELETE}
                                            css="w-full sm:w-auto h-10 px-4 rounded-lg font-medium text-sm"
                                        />

                                        <Button
                                            asChild
                                            variant="outline"
                                            className="w-full sm:w-auto h-10 px-4 rounded-lg border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-100"
                                        >
                                            <Link to="/profile/change-password">
                                                <KeyRound className="w-4 h-4 mr-1.5"/>
                                                Change Password
                                            </Link>
                                        </Button>

                                        <Button
                                            type="button"
                                            className="w-full sm:w-auto h-10 px-5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm"
                                            onClick={handleNavigateToEdit}
                                        >
                                            <Pencil className="w-4 h-4 mr-1.5"/>
                                            Edit Profile
                                        </Button>
                                    </>
                                ) : (
                                    <div className="w-full flex justify-end gap-3">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            className="h-10 px-5 rounded-lg font-medium text-sm text-slate-700 border-slate-200 hover:bg-slate-100"
                                            onClick={() => navigate("/profile")}
                                        >
                                            Cancel
                                        </Button>
                                        <Button
                                            type="submit"
                                            className="h-10 px-6 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm"
                                        >
                                            Save Changes
                                        </Button>
                                    </div>
                                )}
                            </div>
                        </CardFooter>
                    </form>
                </Card>
            </div>
        </div>
    );
};

export default Profile;
