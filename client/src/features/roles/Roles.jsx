import {useEffect} from "react";
import {Link, useNavigate} from "react-router-dom";
import {Lock, Pencil, Plus, Shield} from "lucide-react";

import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import {Button} from "@/components/ui/button";
import {AlertAction} from "@/components/common/AlertAction";
import TableSkeleton from "@/components/common/TableSkeleton";
import StatusBadge from "@/components/common/StatusBadge";
import EmptyState from "@/components/common/EmptyState";
import {ALERT_TYPE, TOAST_TYPE} from "@/constants/app.constants";
import {toastify} from "@/common/toastify.js";
import {SYSTEM_ROLE_NAMES, useRoleMutations, useRolesList} from "./hooks/useRoles";

const Roles = () => {
    const navigate = useNavigate();

    const {data: roles = [], isPending: isPageLoading, isError} = useRolesList();
    const {deleteRole} = useRoleMutations();
    const roleList = Array.isArray(roles) ? roles : [];

    useEffect(() => {
        if (isError) {
            toastify(TOAST_TYPE.ERROR, "Failed to load roles");
        }
    }, [isError]);

    return (
        <div className="bg-slate-50 min-h-screen">

            <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight mb-1">Roles</h1>
                        <p className="text-sm text-slate-500">Manage system roles and permission sets</p>
                    </div>
                    <Button
                        asChild
                        className="bg-blue-600 hover:bg-blue-700 text-white font-medium h-10 px-4 rounded-lg text-sm w-fit"
                    >
                        <Link to="/roles/create">
                            <Plus className="w-4 h-4 mr-2"/> Add Role
                        </Link>
                    </Button>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                    <Table className="bg-white">
                        <TableHeader>
                            <TableRow className="bg-slate-50 border-b border-slate-200 hover:bg-slate-50">
                                <TableHead className="text-xs font-medium text-slate-600 px-5 py-3.5">Role Name</TableHead>
                                <TableHead className="text-xs font-medium text-slate-600 px-5 py-3.5">Permissions</TableHead>
                                <TableHead className="text-xs font-medium text-slate-600 px-5 py-3.5 text-right">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {isPageLoading ? (
                                <TableSkeleton columns={3} rows={4} cellClassName="px-5 py-3.5"/>
                            ) : roleList.length > 0 ? (
                                roleList.map((role) => {
                                    const isSystemRole = SYSTEM_ROLE_NAMES.has(role?.name);
                                    const rolePermissions = Array.isArray(role?.permissions) ? role.permissions : [];
                                    return (
                                        <TableRow
                                            key={role.id}
                                            className="hover:bg-slate-50 border-b border-slate-100 transition-colors"
                                        >
                                            <TableCell className="px-5 py-3.5">
                                                <div className="flex items-center gap-2.5">
                                                    <span className="text-sm font-medium text-slate-900">{role.name}</span>
                                                    {isSystemRole && (
                                                        <StatusBadge variant="slate">
                                                            <Lock className="w-3 h-3 mr-1"/>
                                                            System
                                                        </StatusBadge>
                                                    )}
                                                </div>
                                            </TableCell>
                                            <TableCell className="px-5 py-3.5">
                                                <div className="flex flex-wrap gap-1.5">
                                                    {rolePermissions.length > 0 ? (
                                                        rolePermissions.map((p, idx) => (
                                                            <StatusBadge key={idx} variant="blueSoft">
                                                                {p}
                                                            </StatusBadge>
                                                        ))
                                                    ) : (
                                                        <span className="text-xs text-slate-400">Standard customer access</span>
                                                    )}
                                                </div>
                                            </TableCell>
                                            <TableCell className="px-5 py-3.5 text-right">
                                                <div className="flex justify-end items-center gap-2">
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="icon-sm"
                                                        aria-label={`Edit ${role.name}`}
                                                        className="text-slate-700 border-slate-200 hover:text-blue-600 hover:bg-blue-50"
                                                        onClick={() => navigate(`/roles/${role.id}/edit`)}
                                                    >
                                                        <Pencil className="w-4 h-4"/>
                                                    </Button>
                                                    {!isSystemRole && (
                                                        <AlertAction
                                                            onConfirm={() => deleteRole.mutate(role.id)}
                                                            type={ALERT_TYPE.DELETE}
                                                            title={`Delete "${role.name}" role?`}
                                                            triggerLabel={`Delete ${role.name}`}
                                                            description={`Delete the "${role.name}" role? Users holding this role will lose its permissions.`}
                                                            icon={true}
                                                        />
                                                    )}
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    );
                                })
                            ) : (
                                <TableRow>
                                    <TableCell colSpan={3} className="py-16 text-center">
                                        <EmptyState
                                            variant="inline"
                                            icon={Shield}
                                            title="No roles found"
                                            description="Create a new role to manage permissions"
                                        />
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </div>
            </div>
        </div>
    );
};

export default Roles;
