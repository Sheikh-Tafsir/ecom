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
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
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
                                className="bg-blue-600 hover:bg-blue-700 text-white font-medium h-10 px-5 rounded-lg"
                            >
                                <Plus className="w-4 h-4 mr-2"/>
                                Add Category
                            </Button>
                        </DialogTrigger>

                    <DialogContent className="sm:max-w-[440px]">
                        <DialogHeader>
                            <DialogTitle>{editingCategory ? "Edit Category" : "Create Category"}</DialogTitle>
                        </DialogHeader>

                        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-2">
                            <InputError errors={errors} field={GLOBAL_ERROR}/>

                            <FormField label="Category Name" field="name" errors={errors} required>
                                <Input
                                    placeholder="e.g., Electronics"
                                    {...register("name")}
                                />
                            </FormField>

                            <div className="flex justify-end gap-2 pt-2">
                                <Button type="button" variant="outline" onClick={handleClose}>
                                    Cancel
                                </Button>
                                {isSubmitting ? (
                                    <ButtonLoading/>
                                ) : (
                                    <Button type="submit" className="bg-blue-600 hover:bg-blue-700">
                                        {editingCategory ? "Save Changes" : "Create"}
                                    </Button>
                                )}
                            </div>
                        </form>
                    </DialogContent>
                </Dialog>
            </div>

                {isPending || categories.length > 0 ? (
                    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                        <Table>
                            <TableHeader>
                                <TableRow className="bg-slate-50 border-b border-slate-200">
                                    <TableHead className="font-medium text-slate-600 text-xs py-3.5 px-6">
                                        Name
                                    </TableHead>
                                    <TableHead className="font-medium text-slate-600 text-xs py-3.5 px-6">
                                        Created At
                                    </TableHead>
                                    <TableHead className="font-medium text-slate-600 text-xs py-3.5 px-6 text-right">
                                        Actions
                                    </TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody className={cn(isFetching && !isPending && "opacity-60 transition-opacity")}>
                                {isPending ? (
                                    <TableSkeleton columns={3} rows={5} cellClassName="px-6 py-4"/>
                                ) : categories.map((category) => (
                                    <TableRow key={category.id} className="hover:bg-slate-50 border-b border-slate-100 transition-colors">
                                        <TableCell className="px-6 py-4 font-medium text-slate-900">
                                            {category.name}
                                        </TableCell>
                                        <TableCell className="px-6 py-4 text-sm text-slate-600">
                                            {category.createdAt ? formatDateAndTime(category.createdAt) : "-"}
                                        </TableCell>
                                        <TableCell className="px-6 py-4 text-right">
                                            <div className="flex justify-end gap-2">
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="icon"
                                                    aria-label={`Edit ${category.name}`}
                                                    className="h-9 w-9 border-slate-200 text-slate-700 hover:text-blue-600 hover:bg-blue-50 rounded-lg"
                                                    onClick={() => handleEdit(category)}
                                                >
                                                    <Pencil className="w-4 h-4"/>
                                                </Button>
                                                <AlertAction
                                                    type={ALERT_TYPE.DELETE}
                                                    icon={true}
                                                    description={`Delete category "${category.name}"? Products linked to it will be untagged.`}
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
                    <div className="text-center py-20 bg-white rounded-xl border border-dashed border-slate-300">
                        <FolderTree className="w-12 h-12 text-slate-300 mx-auto mb-3"/>
                        <h3 className="text-base font-semibold text-slate-900 mb-1">No categories yet</h3>
                        <p className="text-sm text-slate-500">Create your first category to help customers browse products.</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default CategoryManager;
