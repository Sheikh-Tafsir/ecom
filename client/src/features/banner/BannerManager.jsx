import {useState, useEffect} from "react";
import {useForm} from "react-hook-form";
import {zodResolver} from "@hookform/resolvers/zod";
import * as z from "zod";
import {Image as ImageIcon, Plus} from "lucide-react";

import {Button} from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import {toastify} from "@/common/toastify";
import {TOAST_TYPE} from "@/constants/app.constants";
import {EmptyState} from "@/components/common/EmptyState";
import TableSkeleton from "@/components/common/TableSkeleton";
import {Table, TableBody, TableHead, TableHeader, TableRow} from "@/components/ui/table";
import BannerForm from "./BannerForm";
import BannerTable from "./BannerTable";
import {useBannerMutations, useBanners} from "./hooks/useBanners";

const bannerSchema = z.object({
    title: z.string().min(1, "Title is required").max(255),
    subtitle: z.string().optional(),
    imageUrl: z.string().url("Must be a valid URL"),
    linkUrl: z.string().optional().refine((val) => {
        if (!val) return true;
        return val.startsWith("/") || /^https?:\/\/.+/.test(val);
    }, "Must be a valid URL or internal path (e.g. /products)"),
    displayOrder: z.coerce.number().int().nonnegative().default(0),
    active: z.boolean().default(true),
});

const EMPTY_BANNER = {
    title: "",
    subtitle: "",
    imageUrl: "",
    linkUrl: "",
    displayOrder: 0,
    active: true,
};

const BannerManager = () => {
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [editingBanner, setEditingBanner] = useState(null);

    const {register, handleSubmit, reset, setError, control, formState: {errors}} = useForm({
        resolver: zodResolver(bannerSchema),
        defaultValues: EMPTY_BANNER,
    });

    const {data: banners = [], isLoading: isPageLoading, isError} = useBanners();

    const handleClose = () => {
        setIsDialogOpen(false);
        setEditingBanner(null);
        reset(EMPTY_BANNER);
    };

    const {saveBannerMutation, deleteBannerMutation} = useBannerMutations({
        setError,
        onSaveSuccess: handleClose,
    });

    useEffect(() => {
        if (isError) {
            toastify(TOAST_TYPE.ERROR, "Failed to load banners");
        }
    }, [isError]);

    useEffect(() => {
        if (editingBanner) {
            reset({
                title: editingBanner.title,
                subtitle: editingBanner.subtitle || "",
                imageUrl: editingBanner.imageUrl,
                linkUrl: editingBanner.linkUrl || "",
                displayOrder: editingBanner.displayOrder,
                active: editingBanner.active,
            });
        } else {
            reset(EMPTY_BANNER);
        }
    }, [editingBanner, reset]);

    const onSubmit = (data) => {
        saveBannerMutation.mutate({id: editingBanner?.id, data});
    };

    const handleEdit = (banner) => {
        setEditingBanner(banner);
        setIsDialogOpen(true);
    };

    return (
        <div className="bg-slate-50 min-h-screen">

            <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8 space-y-6">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight">
                            Banner Management
                        </h1>
                        <p className="text-sm text-slate-500 mt-1">
                            Manage promotional storefront sliders and featured links
                        </p>
                    </div>

                    <Dialog
                        open={isDialogOpen}
                        onOpenChange={(open) => {
                            if (!open) handleClose();
                            else setIsDialogOpen(true);
                        }}
                    >
                        <DialogTrigger asChild>
                            <Button
                                type="button"
                                onClick={() => setEditingBanner(null)}
                                className="font-medium px-5 h-10 rounded-lg"
                            >
                                <Plus className="w-4 h-4 mr-2"/> Add New Banner
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="w-[calc(100%-2rem)] sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
                            <DialogHeader>
                                <DialogTitle className="text-lg font-semibold text-slate-900">
                                    {editingBanner ? "Edit Banner" : "Create New Banner"}
                                </DialogTitle>
                                <DialogDescription className="text-xs text-slate-500">
                                    {editingBanner
                                        ? "Update banner copy, image, destination link, and active state."
                                        : "Add a promotional banner for the storefront carousel."}
                                </DialogDescription>
                            </DialogHeader>
                            <BannerForm
                                register={register}
                                control={control}
                                errors={errors}
                                isPending={saveBannerMutation.isPending}
                                editingBanner={editingBanner}
                                onSubmit={handleSubmit(onSubmit)}
                                onCancel={handleClose}
                            />
                        </DialogContent>
                    </Dialog>
                </div>

                <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden relative">
                    {isPageLoading ? (
                        <Table>
                            <TableHeader>
                                <TableRow className="bg-slate-50 hover:bg-slate-50 transition-none border-b border-slate-200">
                                    <TableHead className="font-medium text-slate-600 text-xs py-3.5 px-5">Preview</TableHead>
                                    <TableHead className="font-medium text-slate-600 text-xs py-3.5 px-5">Title &amp; Subtitle</TableHead>
                                    <TableHead className="font-medium text-slate-600 text-xs py-3.5 px-5 text-center">Order</TableHead>
                                    <TableHead className="font-medium text-slate-600 text-xs py-3.5 px-5 text-center">Status</TableHead>
                                    <TableHead className="font-medium text-slate-600 text-xs py-3.5 px-5 text-right">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                <TableSkeleton columns={5} rows={4} cellClassName="px-5 py-3.5"/>
                            </TableBody>
                        </Table>
                    ) : banners.length === 0 ? (
                        <EmptyState
                            variant="inline"
                            icon={ImageIcon}
                            title="No banners found"
                            description="Add a banner to highlight offers on the homepage."
                            className="py-16 px-4"
                        />
                    ) : (
                        <BannerTable
                            banners={banners}
                            handleEdit={handleEdit}
                            deleteMutation={deleteBannerMutation}
                        />
                    )}
                </div>
            </div>
        </div>
    );
};

export default BannerManager;
