import {useState, useEffect} from "react";
import {useForm} from "react-hook-form";
import {zodResolver} from "@hookform/resolvers/zod";
import * as z from "zod";
import {Image as ImageIcon, Plus} from "lucide-react";

import {Button} from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import {toastify} from "@/common/toastify";
import {TOAST_TYPE} from "@/constants/app.constants";
import TableSkeleton from "@/components/common/TableSkeleton";
import {Table, TableBody} from "@/components/ui/table";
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
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight flex items-center gap-2.5">
                            <ImageIcon className="w-6 h-6 text-blue-600"/>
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
                                className="bg-blue-600 hover:bg-blue-700 text-white font-medium px-5 h-10 rounded-lg"
                            >
                                <Plus className="w-4 h-4 mr-2"/> Add New Banner
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="w-[calc(100%-2rem)] sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
                            <DialogHeader>
                                <DialogTitle className="text-lg font-semibold text-slate-900">
                                    {editingBanner ? "Edit Banner" : "Create New Banner"}
                                </DialogTitle>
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
                            <TableBody>
                                <TableSkeleton columns={5} rows={4} cellClassName="px-6 py-4"/>
                            </TableBody>
                        </Table>
                    ) : banners.length === 0 ? (
                        <div className="py-16 text-center flex flex-col items-center gap-2 text-slate-500">
                            <div className="w-11 h-11 rounded-lg bg-slate-100 flex items-center justify-center mb-1">
                                <ImageIcon className="w-5 h-5 text-slate-400"/>
                            </div>
                            <p className="text-sm font-medium text-slate-700">No banners found</p>
                            <p className="text-xs text-slate-500">Add a banner to highlight offers on the homepage</p>
                        </div>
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
