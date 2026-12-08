import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import {Button} from "@/components/ui/button";
import {Pencil} from "lucide-react";
import {AlertAction} from "@/components/common/AlertAction";
import ImageWithSkeleton from "@/components/common/ImageWithSkeleton";
import StatusBadge from "@/components/common/StatusBadge";
import {ALERT_TYPE} from "@/constants/app.constants";
import {alt, text} from "@/utils/DisplayUtils";

const BannerTable = ({banners, handleEdit, deleteMutation}) => {
    return (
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
                {banners?.map((banner) => (
                    <TableRow key={banner.id} className="hover:bg-slate-50 border-b border-slate-100 transition-colors">
                        <TableCell className="px-5 py-3.5">
                            <ImageWithSkeleton
                                src={banner.imageUrl}
                                alt={alt(banner.title, "Banner preview")}
                                width={240}
                                containerClassName="w-24 h-12 rounded-lg border border-slate-200 bg-slate-50"
                                className="w-full h-full object-cover"
                                loading="lazy"
                            />
                        </TableCell>
                        <TableCell className="px-5 py-3.5">
                            <div className="flex flex-col">
                                <span className="font-medium text-slate-900">{text(banner.title, "Untitled")}</span>
                                <span className="text-xs text-slate-500 line-clamp-1">{banner?.subtitle}</span>
                            </div>
                        </TableCell>
                        <TableCell className="px-5 py-3.5 text-center">
                            <span className="text-sm text-slate-500">{banner.displayOrder}</span>
                        </TableCell>
                        <TableCell className="px-5 py-3.5 text-center">
                            <StatusBadge variant={banner.active ? "emerald" : "slate"}>
                                {banner.active ? "Active" : "Inactive"}
                            </StatusBadge>
                        </TableCell>
                        <TableCell className="px-5 py-3.5 text-right">
                            <div className="flex justify-end gap-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="icon-sm"
                                    aria-label={`Edit ${banner.title}`}
                                    className="border-slate-200 text-slate-700 hover:text-blue-600 hover:bg-blue-50"
                                    onClick={() => handleEdit(banner)}
                                >
                                    <Pencil className="w-4 h-4"/>
                                </Button>
                                <AlertAction
                                    onConfirm={() => deleteMutation.mutate(banner.id)}
                                    type={ALERT_TYPE.DELETE}
                                    description="Are you sure you want to delete this banner?"
                                    icon={true}
                                />
                            </div>
                        </TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    );
};

export default BannerTable;
