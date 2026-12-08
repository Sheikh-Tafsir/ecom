import {useEffect, useCallback} from "react";
import {useForm, Controller} from "react-hook-form";
import {zodResolver} from "@hookform/resolvers/zod";
import {z} from "zod";
import {Filter, RotateCcw, Users as UsersIcon} from "lucide-react";

import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import PaginationButton from "@/components/common/PaginationButton";
import TableSkeleton from "@/components/common/TableSkeleton";
import {cn} from "@/lib/utils";
import FormField from "@/components/common/FormField";
import {handleErrors, GLOBAL_ERROR} from "@/utils/ErrorUtils";
import {FIRST_PAGE, ALL_SELECTED, getSelectValue} from "@/utils/PaginationUtils";
import EmptyState from "@/components/common/EmptyState";
import {UserAvatar} from "@/components/common/UserAvatar";
import {
    Card,
    CardContent,
    CardFooter,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import {Input} from "@/components/ui/input";
import {Button} from "@/components/ui/button";
import {AlertAction} from "@/components/common/AlertAction";
import StatusBadge from "@/components/common/StatusBadge";
import InputError from "@/components/common/InputError";

import {APP_MODULE, ALERT_TYPE} from "@/constants/app.constants";
import {PERMISSION, USER_ROLE} from "@/constants/auth.constants";
import {USER_STATUS} from "@/constants/user.constants";
import {ReportDialog} from "@/components/common/ReportDialog";
import {queryKeys} from "@/services/reactQuery/queryKeys";
import {useListPage} from "@/hooks/useListPage";
import {text} from "@/utils/DisplayUtils";
import {hasPermission} from "@/utils/AuthUtils";
import {useUserStore} from "@/store/useUserStore";
import {fetchUsers, useAvailableRoles, useUserMutations} from "./hooks/useUsers";

const USER_STATUS_VARIANT = {
    [USER_STATUS.ACTIVE]: "emerald",
    [USER_STATUS.NOT_VERIFIED]: "amber",
    [USER_STATUS.SUSPENDED]: "orange",
    [USER_STATUS.INACTIVE]: "slate",
    [USER_STATUS.DELETED]: "red",
    [USER_STATUS.BANNED]: "red",
};

const userFilterSchema = z.object({
    name: z.string().optional(),
    role: z.string().optional(),
    status: z.string().optional(),
});

const Users = () => {
    const {user: currentUser} = useUserStore();
    const canManageUsers = hasPermission(currentUser, PERMISSION.SUPER_ADMIN_ACCESS);

    const {
        register,
        handleSubmit,
        reset,
        setError,
        formState: {errors},
        control,
    } = useForm({
        resolver: zodResolver(userFilterSchema),
        defaultValues: {
            name: "",
            role: ALL_SELECTED,
            status: ALL_SELECTED,
        },
    });

    const {
        items: users,
        totalPages,
        filters,
        query: {isPending: isUsersPending, isFetching: isUsersFetching},
        updateQuery,
        navigate,
    } = useListPage({
        queryKey: (f) => queryKeys.users.list(f),
        queryFn: fetchUsers,
        extraFilters: (qp) => ({
            name: qp.name || "",
            role: qp.role || ALL_SELECTED,
            status: qp.status || ALL_SELECTED,
        }),
        errorMessage: "Failed to load users",
        onError: (error) => handleErrors(error, setError),
    });

    const {data: availableRoles = []} = useAvailableRoles();
    const {updateUser, deleteUser} = useUserMutations({setError});

    const roleFilterOptions = availableRoles.length > 0
        ? availableRoles.map((r) => r.name)
        : Object.values(USER_ROLE);

    const {name, role, status} = filters;

    useEffect(() => {
        reset({name, role, status});
    }, [name, role, status, reset]);

    const handleFilter = useCallback(
        (data) => {
            updateQuery({
                name: data.name?.trim() || "",
                role: data.role || "",
                status: data.status || "",
                page: FIRST_PAGE,
            });
        },
        [updateQuery]
    );

    const handleResetFilters = useCallback(() => {
        reset({name: "", role: ALL_SELECTED, status: ALL_SELECTED});
        updateQuery({
            name: "",
            role: "",
            status: "",
            page: FIRST_PAGE,
        });
    }, [reset, updateQuery]);

    const hasActiveFilters = Boolean(name || (role && role !== ALL_SELECTED) || (status && status !== ALL_SELECTED));

    const handleStatusToggle = (e, user) => {
        e.stopPropagation();
        const nextStatus = user.status === USER_STATUS.ACTIVE
            ? USER_STATUS.SUSPENDED
            : USER_STATUS.ACTIVE;
        updateUser.mutate({id: user.id, status: nextStatus});
    };

    const showUsersSkeleton = isUsersPending || (isUsersFetching && users.length === 0);

    return (
        <div className="bg-slate-50 min-h-screen">

            <div className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 py-6 md:py-8">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight mb-1">Users</h1>
                        <p className="text-sm text-slate-500">Manage user accounts, role assignments, and access status</p>
                    </div>
                    <ReportDialog module={APP_MODULE.USER}/>
                </div>

                <div className="grid lg:grid-cols-12 gap-6 items-start">
                    {/* Filter Sidebar */}
                    <Card className="lg:col-span-3 border border-slate-200 shadow-sm rounded-xl overflow-hidden bg-white lg:sticky lg:top-20">
                        <form onSubmit={handleSubmit(handleFilter)}>
                            <CardHeader className="bg-white border-b border-slate-200 px-5 py-4">
                                <CardTitle className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                                    <Filter className="w-4 h-4 text-slate-500"/>
                                    Filter Users
                                </CardTitle>
                            </CardHeader>

                            <CardContent className="space-y-4 p-5">
                                <InputError errors={errors} field={GLOBAL_ERROR}/>

                                <FormField label="Name" field="name" errors={errors} labelClassName="text-xs font-medium text-slate-700">
                                    <Input
                                        id="name"
                                        placeholder="Search by name..."
                                        aria-invalid={Boolean(errors.name)}
                                        className="h-10 rounded-lg border-slate-200"
                                        {...register("name")}
                                    />
                                </FormField>

                                <FormField label="Role" field="role" errors={errors} labelClassName="text-xs font-medium text-slate-700">
                                    <Controller
                                        name="role"
                                        control={control}
                                        render={({field}) => (
                                            <Select
                                                onValueChange={field.onChange}
                                                value={getSelectValue(field.value)}
                                            >
                                                <SelectTrigger className="h-10 rounded-lg border-slate-200">
                                                    <SelectValue placeholder="All Roles"/>
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value={ALL_SELECTED}>All Roles</SelectItem>
                                                    {roleFilterOptions.map((roleName) => (
                                                        <SelectItem key={roleName} value={roleName}>
                                                            {roleName}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        )}
                                    />
                                </FormField>

                                <FormField label="Status" field="status" errors={errors} labelClassName="text-xs font-medium text-slate-700">
                                    <Controller
                                        name="status"
                                        control={control}
                                        render={({field}) => (
                                            <Select
                                                onValueChange={field.onChange}
                                                value={getSelectValue(field.value)}
                                            >
                                                <SelectTrigger className="h-10 rounded-lg border-slate-200">
                                                    <SelectValue placeholder="All Status"/>
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value={ALL_SELECTED}>All Status</SelectItem>
                                                    {Object.values(USER_STATUS).map((value) => (
                                                        <SelectItem key={value} value={value}>
                                                            {value}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        )}
                                    />
                                </FormField>
                            </CardContent>

                            <CardFooter className="px-5 pb-5 pt-0 flex flex-col gap-2">
                                <Button
                                    type="submit"
                                    className="w-full h-10 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
                                >
                                    Apply Filters
                                </Button>
                                {hasActiveFilters && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={handleResetFilters}
                                        className="w-full h-10 rounded-lg border-slate-200 text-slate-700 hover:bg-slate-50 text-sm font-medium"
                                    >
                                        <RotateCcw className="w-3.5 h-3.5 mr-1.5"/>
                                        Reset Filters
                                    </Button>
                                )}
                            </CardFooter>
                        </form>
                    </Card>

                    <div className="lg:col-span-9 min-w-0 space-y-6">
                        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                            <Table className="bg-white">
                                <TableHeader>
                                    <TableRow className="bg-slate-50 border-b border-slate-200 hover:bg-slate-50">
                                        <TableHead className="text-xs font-medium text-slate-600 px-5 py-3.5">User</TableHead>
                                        <TableHead className="text-xs font-medium text-slate-600 px-5 py-3.5">Email</TableHead>
                                        <TableHead className="text-xs font-medium text-slate-600 px-5 py-3.5">Roles</TableHead>
                                        <TableHead className="text-xs font-medium text-slate-600 px-5 py-3.5 text-center">Status</TableHead>
                                        {canManageUsers && (
                                            <TableHead className="text-xs font-medium text-slate-600 px-5 py-3.5 text-right">Actions</TableHead>
                                        )}
                                    </TableRow>
                                </TableHeader>
                                <TableBody className={cn(isUsersFetching && users.length > 0 && "opacity-60 transition-opacity")}>
                                    {showUsersSkeleton ? (
                                        <TableSkeleton columns={canManageUsers ? 5 : 4} rows={6} cellClassName="px-5 py-3.5"/>
                                    ) : users && users.length > 0 ? (
                                        users.map((user) => {
                                            const isSelf = currentUser?.id && String(currentUser.id) === String(user.id);
                                            const isProtectedSuperAdmin = Boolean(user.roles?.includes(USER_ROLE.SUPER_ADMIN));
                                            return (
                                                <TableRow
                                                    key={user.id}
                                                    onClick={() => navigate(`/users/${user.id}`)}
                                                    className="cursor-pointer hover:bg-slate-50 border-b border-slate-100 transition-colors"
                                                >
                                                    <TableCell className="px-5 py-3.5">
                                                        <div className="flex items-center gap-2.5">
                                                            <UserAvatar name={user.name || user.email} image={user.image} size="sm"/>
                                                            <span className="text-sm font-medium text-slate-900">{text(user.name)}</span>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="px-5 py-3.5">
                                                        <span className="text-xs text-slate-600">{text(user.email)}</span>
                                                    </TableCell>
                                                    <TableCell className="px-5 py-3.5">
                                                        <div className="flex flex-wrap gap-1">
                                                            {user.roles?.map((r, index) => (
                                                                <StatusBadge key={index} variant="blueSoft">
                                                                    {r}
                                                                </StatusBadge>
                                                            ))}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="px-5 py-3.5 text-center">
                                                        <StatusBadge variant={USER_STATUS_VARIANT[user.status] || "slate"}>
                                                            {text(user.status)}
                                                        </StatusBadge>
                                                    </TableCell>
                                                    {canManageUsers && (
                                                        <TableCell className="px-5 py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                                                            {isSelf ? (
                                                                <span className="text-xs text-slate-400">You</span>
                                                            ) : isProtectedSuperAdmin ? (
                                                                <span className="text-xs text-slate-400">Protected</span>
                                                            ) : (
                                                                <div className="flex justify-end items-center gap-2">
                                                                    {(user.status === USER_STATUS.ACTIVE || user.status === USER_STATUS.SUSPENDED) && (
                                                                        <Button
                                                                            type="button"
                                                                            variant="outline"
                                                                            size="sm"
                                                                            disabled={updateUser.isPending}
                                                                            className="h-8 px-3 rounded-lg font-medium text-xs text-slate-700 border-slate-200 hover:bg-slate-50"
                                                                            onClick={(e) => handleStatusToggle(e, user)}
                                                                        >
                                                                            {user.status === USER_STATUS.ACTIVE ? "Suspend" : "Activate"}
                                                                        </Button>
                                                                    )}
                                                                    {user.status !== USER_STATUS.BANNED && user.status !== USER_STATUS.DELETED && (
                                                                        <AlertAction
                                                                            onConfirm={() => deleteUser.mutate(user.id)}
                                                                            type={ALERT_TYPE.DELETE}
                                                                            title="Ban this user?"
                                                                            triggerLabel={`Ban ${user.name || "user"}`}
                                                                            confirmLabel="Ban User"
                                                                            description="Ban this user? All active sessions will be revoked immediately."
                                                                            icon={true}
                                                                            css="h-8 w-8"
                                                                        />
                                                                    )}
                                                                </div>
                                                            )}
                                                        </TableCell>
                                                    )}
                                                </TableRow>
                                            );
                                        })
                                    ) : (
                                        <TableRow>
                                            <TableCell colSpan={canManageUsers ? 5 : 4} className="py-16 text-center">
                                                <EmptyState
                                                    variant="inline"
                                                    icon={UsersIcon}
                                                    title="No users found"
                                                    description="Try adjusting your filters"
                                                />
                                            </TableCell>
                                        </TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </div>

                        <PaginationButton totalPages={totalPages}/>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Users;
