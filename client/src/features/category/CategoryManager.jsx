import {useEffect, useState} from "react";
import {useForm} from "react-hook-form";
import {zodResolver} from "@hookform/resolvers/zod";
import * as z from "zod";
import {FolderTree, Pencil, Plus} from "lucide-react";

import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import FormField from "@/components/common/FormField";
import InputError from "@/components/common/InputError";
import {ButtonLoading} from "@/components/common/ButtonLoading";
import {AlertAction} from "@/components/common/AlertAction";
import {EmptyState} from "@/components/common/EmptyState";
import TableSkeleton from "@/components/common/TableSkeleton";
import {cn} from "@/lib/utils";
import {ALERT_TYPE} from "@/constants/app.constants";
import {GLOBAL_ERROR} from "@/utils/ErrorUtils";
import {formatDateAndTime} from "@/utils/DateUtils";
import {useCategories, useCategoryMutations} from "./hooks/useCategories";

const categorySchema = z.object({
    name: z.string().trim().min(1, "Category name is required").max(100, "Name cannot exceed 100 characters"),
});

const CategoryManager = () => {
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [editingCategory, setEditingCategory] = useState(null);

    const {
        register,
        handleSubmit,
        reset,
        setError,
        formState: {errors},
    } = useForm({
        resolver: zodResolver(categorySchema),
        defaultValues: {name: ""},
    });

    const {data: categories = [], isPending, isFetching} = useCategories();

    const handleClose = () => {
        setIsDialogOpen(false);
        setEditingCategory(null);
        reset({name: ""});
    };

    const {saveMutation, deleteMutation} = useCategoryMutations({
        setError,
        onSaveSuccess: handleClose,
    });

    useEffect(() => {
        reset({name: editingCategory?.name || ""});
    }, [editingCategory, reset]);

    const onSubmit = (data) => {
        saveMutation.mutate({id: editingCategory?.id, data});
    };

    const handleEdit = (category) => {
        setEditingCategory(category);
        setIsDialogOpen(true);
    };

    const isSubmitting = saveMutation.isPending;

    return (
        <div className="bg-slate-50 min-h-screen">
            <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8 space-y-6">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight">Categories</h1>
                        <p className="text-sm text-slate-500 mt-1">Organize products into browseable store categories</p>
                    </div>

                    <Dialog open={isDialogOpen} onOpenChange={(open) => {
                        if (!open) handleClose();
                        else setIsDialogOpen(true);
                    }}>
                        <DialogTrigger asChild>
                            <Button
                                type="button"
                                onClick={() => setEditingCategory(null)}
                                className="font-medium h-10 px-5 rounded-lg"
                            >
                                <Plus className="w-4 h-4 mr-2"/>
                                Add Category
                            </Button>
                        </DialogTrigger>

                    <DialogContent className="w-[calc(100%-2rem)] sm:max-w-[440px] max-h-[90vh] overflow-y-auto">
                        <DialogHeader>
                            <DialogTitle className="text-lg font-semibold text-slate-900">
                                {editingCategory ? "Edit Category" : "Create Category"}
                            </DialogTitle>
                            <DialogDescription className="text-xs text-slate-500">
                                {editingCategory
                                    ? "Update the display name for this product category."
                                    : "Add a category to organize storefront products."}
                            </DialogDescription>
                        </DialogHeader>

                        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-2">
                            <InputError errors={errors} field={GLOBAL_ERROR}/>

                            <FormField label="Category Name" field="name" errors={errors} required>
                                <Input
                                    id="name"
                                    placeholder="e.g., Electronics"
                                    aria-invalid={Boolean(errors.name)}
                                    className="h-10"
                                    {...register("name")}
                                />
                            </FormField>

                            <DialogFooter className="pt-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={isSubmitting}
                                    onClick={handleClose}
                                >
                                    Cancel
                                </Button>
                                {isSubmitting ? (
                                    <ButtonLoading/>
                                ) : (
                                    <Button type="submit">
                                        {editingCategory ? "Save Changes" : "Create"}
                                    </Button>
                                )}
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>
            </div>

                {isPending || categories.length > 0 ? (
                    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                        <Table>
                            <TableHeader>
                                <TableRow className="bg-slate-50 hover:bg-slate-50 transition-none border-b border-slate-200">
                                    <TableHead className="font-medium text-slate-600 text-xs py-3.5 px-5">
                                        Name
                                    </TableHead>
                                    <TableHead className="font-medium text-slate-600 text-xs py-3.5 px-5">
                                        Created At
                                    </TableHead>
                                    <TableHead className="font-medium text-slate-600 text-xs py-3.5 px-5 text-right">
                                        Actions
                                    </TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody className={cn(isFetching && !isPending && "opacity-60 transition-opacity")}>
                                {isPending ? (
                                    <TableSkeleton columns={3} rows={5} cellClassName="px-5 py-3.5"/>
                                ) : categories.map((category) => (
                                    <TableRow key={category.id} className="hover:bg-slate-50 border-b border-slate-100 transition-colors">
                                        <TableCell className="px-5 py-3.5 font-medium text-slate-900">
                                            {category.name}
                                        </TableCell>
                                        <TableCell className="px-5 py-3.5 text-sm text-slate-600">
                                            {category.createdAt ? formatDateAndTime(category.createdAt) : "-"}
                                        </TableCell>
                                        <TableCell className="px-5 py-3.5 text-right">
                                            <div className="flex justify-end gap-2">
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="icon-sm"
                                                    aria-label={`Edit ${category.name}`}
                                                    className="border-slate-200 text-slate-700 hover:text-blue-600 hover:bg-blue-50"
                                                    onClick={() => handleEdit(category)}
                                                >
                                                    <Pencil className="w-4 h-4"/>
                                                </Button>
                                                <AlertAction
                                                    type={ALERT_TYPE.DELETE}
                                                    icon={true}
                                                    title="Delete Category"
                                                    description={`Delete category "${category.name}"? Products linked to it will be untagged.`}
                                                    confirmLabel="Delete"
                                                    onConfirm={() => deleteMutation.mutate(category.id)}
                                                />
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                ) : (
                    <EmptyState
                        icon={FolderTree}
                        title="No categories yet"
                        description="Create your first category to help customers browse products."
                    />
                )}
            </div>
        </div>
    );
};

export default CategoryManager;
