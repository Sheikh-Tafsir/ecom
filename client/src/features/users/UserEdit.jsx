import {useEffect} from "react";
import {useLocation, useNavigate, useParams} from "react-router-dom";
import {Controller, useForm} from "react-hook-form";
import {zodResolver} from "@hookform/resolvers/zod";
import {z} from "zod";
import {Calendar, Mail, Shield, UserCheck, UserCog} from "lucide-react";

import {Button} from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import {Label} from "@/components/ui/label";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {MultiSelect} from "@/components/common/MultiSelect";
import {ButtonLoading} from "@/components/common/ButtonLoading";
import {AlertAction} from "@/components/common/AlertAction";
import {BackButton} from "@/components/common/BackButton";
import FormField from "@/components/common/FormField";
import FormCardSkeleton from "@/components/common/FormCardSkeleton";
import InputError from "@/components/common/InputError";
import StatusBadge from "@/components/common/StatusBadge";

import {ALERT_TYPE, TOAST_TYPE} from "@/constants/app.constants";
import {PERMISSION} from "@/constants/auth.constants";
import {USER_STATUS} from "@/constants/user.constants";
import {toastify} from "@/common/toastify.js";
import {useUserStore} from "@/store/useUserStore";
import {hasPermission} from "@/utils/AuthUtils";
import {formatDateAndTime} from "@/utils/DateUtils";
import {text} from "@/utils/DisplayUtils";
import {GLOBAL_ERROR} from "@/utils/ErrorUtils";
import {useAvailableRoles, useUserDetails, useUserMutations} from "./hooks/useUsers";

const UserEditSchema = z.object({
    roleNames: z.array(z.string()).min(1, "Select at least one role"),
    status: z.string().min(1, "Status is required"),
});

const STATUS_BADGE_VARIANT = {
    [USER_STATUS.ACTIVE]: "emerald",
    [USER_STATUS.NOT_VERIFIED]: "amber",
    [USER_STATUS.SUSPENDED]: "orange",
    [USER_STATUS.INACTIVE]: "slate",
    [USER_STATUS.DELETED]: "red",
    [USER_STATUS.BANNED]: "red",
};

const EDITABLE_STATUSES = [USER_STATUS.ACTIVE, USER_STATUS.SUSPENDED, USER_STATUS.BANNED];

const UserEdit = () => {
    const {id} = useParams();
    const navigate = useNavigate();
    const location = useLocation();
    const isEditable = location.pathname.endsWith("/edit");

    const {user: currentUser} = useUserStore();
    const canManageUsers = hasPermission(currentUser, PERMISSION.SUPER_ADMIN_ACCESS);
    const isSelf = Boolean(currentUser?.id && id && String(currentUser.id) === String(id));

    const {
        handleSubmit,
        reset,
        setError,
        control,
        formState: {errors},
    } = useForm({
        resolver: zodResolver(UserEditSchema),
        defaultValues: {
            roleNames: [],
            status: USER_STATUS.ACTIVE,
        },
    });

    const {data: user, isPending: isUserPending, isError: isUserError} = useUserDetails(id);
    const {data: roles = [], isPending: isRolesPending, isError: isRolesError} = useAvailableRoles();
    const {updateUser, deleteUser} = useUserMutations({
        userId: id,
        setError,
        redirectOnSave: true,
        redirectOnDelete: true,
    });

    useEffect(() => {
        if (!user) return;
        reset({
            roleNames: user.roles || [],
            status: user.status || USER_STATUS.ACTIVE,
        });
    }, [user, reset]);

    useEffect(() => {
        if (isUserError) {
            toastify(TOAST_TYPE.ERROR, "Failed to load user details");
        }
        if (isRolesError) {
            toastify(TOAST_TYPE.ERROR, "Failed to load roles");
        }
    }, [isUserError, isRolesError]);

    const onSubmit = (data) => {
        updateUser.mutate({
            id,
            roles: data.roleNames,
            status: data.status,
        });
    };

    const isPageLoading = (isUserPending || isRolesPending) && !user;
    const initials = (user?.name || user?.email || "U").slice(0, 2).toUpperCase();

    if (isPageLoading) {
        return (
            <FormCardSkeleton
                backUrl="/users"
                backLabel="Back to Users"
                showAvatar
                fields={3}
                maxWidthClass="max-w-4xl"
            />
        );
    }

    return (
        <div className="bg-slate-50 min-h-screen">
            <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 pb-8 md:pt-4 md:pb-8 space-y-4">
                <div className="flex items-center justify-between gap-4">
                    <BackButton url="/users" label="Back to Users"/>
                </div>

                <div>
                    <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight">
                        {isEditable ? "Edit User Access" : "User Details"}
                    </h1>
                    <p className="text-sm text-slate-500 mt-1">
                        {isEditable
                            ? "Update assigned roles and account status"
                            : "Inspect account profile, assigned roles, and status"}
                    </p>
                </div>

                <Card className="border border-slate-200 shadow-sm rounded-xl overflow-hidden bg-white">
                    <form onSubmit={handleSubmit(onSubmit)}>
                        <CardHeader className="bg-white border-b border-slate-200 p-6">
                            <div className="flex flex-col sm:flex-row items-center gap-5">
                                {user?.image ? (
                                    <img
                                        src={user.image}
                                        alt={user?.name || "User"}
                                        className="w-16 h-16 rounded-full object-cover border border-slate-200 shrink-0"
                                    />
                                ) : (
                                    <div className="w-16 h-16 rounded-full bg-slate-800 text-white flex items-center justify-center text-lg font-medium shrink-0">
                                        {initials}
                                    </div>
                                )}

                                <div className="text-center sm:text-left space-y-1.5 min-w-0 flex-1">
                                    <CardTitle className="text-xl font-semibold text-slate-900 tracking-tight truncate">
                                        {text(user?.name, "Unnamed User")}
                                    </CardTitle>
                                    <CardDescription className="text-slate-500 flex items-center justify-center sm:justify-start gap-1.5 text-sm truncate">
                                        <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0"/>
                                        <span className="truncate">{text(user?.email)}</span>
                                    </CardDescription>
                                    <div className="flex flex-wrap justify-center sm:justify-start gap-2 pt-1">
                                        <StatusBadge variant={STATUS_BADGE_VARIANT[user?.status] || "slate"}>
                                            {text(user?.status, "Unknown")}
                                        </StatusBadge>
                                        {user?.roles?.map((role) => (
                                            <StatusBadge key={role} variant="blueSoft">
                                                {role}
                                            </StatusBadge>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </CardHeader>

                        <CardContent className="p-6 space-y-6">
                            <InputError errors={errors} field={GLOBAL_ERROR}/>

                            <div className="grid lg:grid-cols-2 gap-8">
                                {/* Account Overview */}
                                <div className="space-y-4">
                                    <h3 className="text-sm font-semibold text-slate-900 border-b border-slate-100 pb-2">
                                        Account Overview
                                    </h3>

                                    <div className="space-y-4">
                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-medium text-slate-600">
                                                Full Name
                                            </Label>
                                            <div className="h-10 rounded-lg bg-slate-50 border border-slate-200 px-3.5 flex items-center text-slate-800 text-sm">
                                                {text(user?.name)}
                                            </div>
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-medium text-slate-600">
                                                Email Address
                                            </Label>
                                            <div className="h-10 rounded-lg bg-slate-50 border border-slate-200 px-3.5 flex items-center text-slate-700 text-sm min-w-0">
                                                <span className="truncate">{text(user?.email)}</span>
                                            </div>
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-medium text-slate-600">
                                                Joined On
                                            </Label>
                                            <div className="h-10 rounded-lg bg-slate-50 border border-slate-200 px-3.5 flex items-center gap-2 text-slate-700 text-sm">
                                                <Calendar className="w-4 h-4 text-slate-400 shrink-0"/>
                                                {user?.createdAt ? formatDateAndTime(user.createdAt) : "-"}
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Roles & Status Control */}
                                <div className="space-y-4">
                                    <h3 className="text-sm font-semibold text-slate-900 border-b border-slate-100 pb-2">
                                        Roles &amp; Permissions
                                    </h3>

                                    {isEditable ? (
                                        <div className="space-y-4">
                                            <FormField
                                                label="Assigned Roles"
                                                field="roleNames"
                                                errors={errors}
                                                required
                                                labelClassName="text-xs font-medium text-slate-700"
                                            >
                                                <Controller
                                                    name="roleNames"
                                                    control={control}
                                                    render={({field}) => (
                                                        <MultiSelect
                                                            options={roles?.map((role) => ({
                                                                label: role.name,
                                                                value: role.name,
                                                            })) || []}
                                                            selected={field.value || []}
                                                            onChange={field.onChange}
                                                            placeholder="Select roles..."
                                                            className="min-h-10 rounded-lg border-slate-200"
                                                        />
                                                    )}
                                                />
                                            </FormField>

                                            <FormField
                                                label="Account Status"
                                                field="status"
                                                errors={errors}
                                                required
                                                labelClassName="text-xs font-medium text-slate-700"
                                            >
                                                <Controller
                                                    name="status"
                                                    control={control}
                                                    render={({field}) => (
                                                        <Select
                                                            value={field.value}
                                                            onValueChange={field.onChange}
                                                            disabled={isSelf}
                                                        >
                                                            <SelectTrigger className="h-10 rounded-lg border-slate-200">
                                                                <SelectValue placeholder="Select status"/>
                                                            </SelectTrigger>
                                                            <SelectContent>
                                                                {EDITABLE_STATUSES.map((statusOption) => (
                                                                    <SelectItem key={statusOption} value={statusOption}>
                                                                        {statusOption}
                                                                    </SelectItem>
                                                                ))}
                                                            </SelectContent>
                                                        </Select>
                                                    )}
                                                />
                                            </FormField>

                                            {isSelf && (
                                                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2.5">
                                                    Self-protection enabled: you cannot deactivate or remove Super Admin access from your own account.
                                                </p>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="space-y-4">
                                            <div className="space-y-1.5">
                                                <Label className="text-xs font-medium text-slate-600">
                                                    Assigned Roles
                                                </Label>
                                                <div className="min-h-10 rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2 flex flex-wrap gap-2 items-center">
                                                    {user?.roles?.length ? (
                                                        user.roles.map((role) => (
                                                            <StatusBadge key={role} variant="blueSoft">
                                                                <Shield className="w-3 h-3 mr-1"/>
                                                                {role}
                                                            </StatusBadge>
                                                        ))
                                                    ) : (
                                                        <span className="text-sm text-slate-400">No roles assigned</span>
                                                    )}
                                                </div>
                                            </div>

                                            <div className="space-y-1.5">
                                                <Label className="text-xs font-medium text-slate-600">
                                                    Account Status
                                                </Label>
                                                <div className="h-10 rounded-lg bg-slate-50 border border-slate-200 px-3.5 flex items-center gap-2">
                                                    <UserCheck className="w-4 h-4 text-slate-400"/>
                                                    <StatusBadge variant={STATUS_BADGE_VARIANT[user?.status] || "slate"}>
                                                        {text(user?.status, "Unknown")}
                                                    </StatusBadge>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </CardContent>

                        {canManageUsers && (
                            <CardFooter className="bg-slate-50 border-t border-slate-200 px-6 py-4">
                                {updateUser.isPending ? (
                                    <ButtonLoading className="h-10 px-6 rounded-lg bg-blue-600"/>
                                ) : !isEditable ? (
                                    <div className="w-full flex flex-col sm:flex-row justify-end gap-3">
                                        {!isSelf && (
                                            <AlertAction
                                                onConfirm={() => deleteUser.mutate(id)}
                                                type={ALERT_TYPE.DELETE}
                                                description="Are you sure you want to ban this user? Their active sessions will be revoked immediately."
                                                css="sm:w-36 h-10 rounded-lg font-medium text-sm"
                                            />
                                        )}
                                        <Button
                                            type="button"
                                            className="h-10 px-5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
                                            onClick={() => navigate(`/users/${id}/edit`)}
                                        >
                                            <UserCog className="w-4 h-4 mr-2"/>
                                            Edit Roles &amp; Status
                                        </Button>
                                    </div>
                                ) : (
                                    <div className="w-full flex justify-end gap-3">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            className="h-10 px-5 rounded-lg font-medium text-sm border-slate-200 text-slate-700 hover:bg-slate-100"
                                            onClick={() => navigate(`/users/${id}`)}
                                        >
                                            Cancel
                                        </Button>
                                        <Button
                                            type="submit"
                                            className="h-10 px-6 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
                                        >
                                            Save Changes
                                        </Button>
                                    </div>
                                )}
                            </CardFooter>
                        )}
                    </form>
                </Card>
            </div>
        </div>
    );
};

export default UserEdit;
