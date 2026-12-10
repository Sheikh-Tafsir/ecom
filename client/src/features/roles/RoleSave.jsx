import {useEffect} from "react";
import {useNavigate, useParams} from "react-router-dom";
import {Controller, useForm} from "react-hook-form";
import {zodResolver} from "@hookform/resolvers/zod";
import {z} from "zod";
import {Lock, ShieldCheck} from "lucide-react";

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
import {MultiSelect} from "@/components/common/MultiSelect";
import FormCardSkeleton from "@/components/common/FormCardSkeleton";
import StatusBadge from "@/components/common/StatusBadge";
import {TOAST_TYPE} from "@/constants/app.constants";
import {toastify} from "@/common/toastify.js";
import {GLOBAL_ERROR} from "@/utils/ErrorUtils";
import {
    SYSTEM_ROLE_NAMES,
    useRoleDetails,
    useRoleMutations,
    useRolePermissions,
} from "./hooks/useRoles";

const RoleSchema = z.object({
    name: z.string().trim().min(2, "Role name must be at least 2 characters")
        .max(50, "Role name cannot exceed 50 characters"),
    permissions: z.array(z.string()).min(1, "Select at least one permission"),
});

const RoleSave = () => {
    const {id} = useParams();
    const navigate = useNavigate();
    const isEditMode = Boolean(id);

    const {
        register,
        handleSubmit,
        reset,
        control,
        setError,
        formState: {errors},
    } = useForm({
        resolver: zodResolver(RoleSchema),
        defaultValues: {
            name: "",
            permissions: [],
        },
    });

    const {data: role, isPending: isRoleLoading, isError: isRoleError} = useRoleDetails(id);
    const {data: availablePermissions = [], isPending: isPermissionsLoading} = useRolePermissions();
    const {saveRole} = useRoleMutations({roleId: id, setError, redirectOnSave: true});

    const isSystemRole = Boolean(isEditMode && role?.name && SYSTEM_ROLE_NAMES.has(role.name));

    useEffect(() => {
        if (!role) return;
        reset({
            name: role.name || "",
            permissions: Array.isArray(role.permissions) ? role.permissions : [],
        });
    }, [role, reset]);

    useEffect(() => {
        if (isRoleError) {
            toastify(TOAST_TYPE.ERROR, "Failed to load role details");
        }
    }, [isRoleError]);

    const onSubmit = (data) => {
        saveRole.mutate({
            name: data.name,
            permissions: data.permissions,
        });
    };

    const permissionList = Array.isArray(availablePermissions) ? availablePermissions : [];
    const permissionOptions = permissionList.map((permission) => ({
        label: permission,
        value: permission,
    }));

    const isLoading = (isEditMode && isRoleLoading && !role) || (isPermissionsLoading && permissionList.length === 0);

    if (isLoading) {
        return (
            <FormCardSkeleton
                backUrl="/roles"
                backLabel="Back to Roles"
                fields={2}
                maxWidthClass="max-w-4xl"
            />
        );
    }

    return (
        <div className="bg-slate-50 min-h-screen">
            <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 pb-8 md:pt-4 md:pb-8 space-y-4">
                <BackButton url="/roles" label="Back to Roles"/>

                <div>
                    <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight">
                        {isEditMode ? "Edit Role" : "Create Role"}
                    </h1>
                    <p className="text-sm text-slate-500 mt-1">
                        {isEditMode
                            ? "Update role permissions for assigned users"
                            : "Define a custom role with fine-grained access permissions"}
                    </p>
                </div>

                <Card className="border border-slate-200 shadow-sm rounded-xl overflow-hidden bg-white">
                    <form onSubmit={handleSubmit(onSubmit)}>
                        <CardHeader className="bg-white border-b border-slate-200 px-6 py-4">
                            <div className="flex items-center justify-between gap-4">
                                <div className="flex items-center gap-2.5">
                                    <ShieldCheck className="w-4 h-4 text-slate-500"/>
                                    <div>
                                        <CardTitle className="text-base font-semibold text-slate-900">
                                            {isEditMode ? role?.name || "Role Configuration" : "New Role Details"}
                                        </CardTitle>
                                        <CardDescription className="text-xs text-slate-500 mt-0.5">
                                            Configure the role name and system access authorities
                                        </CardDescription>
                                    </div>
                                </div>

                                {isSystemRole && (
                                    <StatusBadge variant="blueSoft" className="shrink-0">
                                        <Lock className="w-3 h-3 mr-1"/>
                                        System Role
                                    </StatusBadge>
                                )}
                            </div>
                        </CardHeader>

                        <CardContent className="p-6 space-y-5">
                            <InputError errors={errors} field={GLOBAL_ERROR}/>

                            <div className="grid lg:grid-cols-2 gap-6">
                                <FormField
                                    label="Role Name"
                                    field="name"
                                    errors={errors}
                                    required
                                    helperText={isSystemRole ? "Built-in system role names are locked" : undefined}
                                    labelClassName="text-xs font-medium text-slate-700"
                                >
                                    <Input
                                        id="name"
                                        readOnly={isSystemRole}
                                        placeholder="e.g. Support Manager"
                                        aria-invalid={Boolean(errors.name)}
                                        className="h-10 rounded-lg border-slate-200 read-only:bg-slate-50 read-only:text-slate-500"
                                        {...register("name")}
                                    />
                                </FormField>

                                <FormField
                                    label="Permissions"
                                    field="permissions"
                                    errors={errors}
                                    required
                                    labelClassName="text-xs font-medium text-slate-700"
                                >
                                    <Controller
                                        name="permissions"
                                        control={control}
                                        render={({field}) => (
                                            <MultiSelect
                                                options={permissionOptions}
                                                selected={field.value || []}
                                                onChange={field.onChange}
                                                placeholder="Select permissions..."
                                                className="min-h-10 rounded-lg border-slate-200"
                                            />
                                        )}
                                    />
                                </FormField>
                            </div>
                        </CardContent>

                        <CardFooter className="bg-slate-50 border-t border-slate-200 px-6 py-4 flex justify-end gap-3">
                            <Button
                                type="button"
                                variant="outline"
                                disabled={saveRole.isPending}
                                className="h-10 px-5 rounded-lg font-medium text-sm border-slate-200 text-slate-700 hover:bg-slate-100"
                                onClick={() => navigate("/roles")}
                            >
                                Cancel
                            </Button>

                            {saveRole.isPending ? (
                                <ButtonLoading className="h-10 px-6 rounded-lg"/>
                            ) : (
                                <Button
                                    type="submit"
                                    className="h-10 px-6 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
                                >
                                    {isEditMode ? "Save Changes" : "Create Role"}
                                </Button>
                            )}
                        </CardFooter>
                    </form>
                </Card>
            </div>
        </div>
    );
};

export default RoleSave;
