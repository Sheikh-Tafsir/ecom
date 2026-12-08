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
import {ALERT_TYPE} from "@/constants/app.constants";

const FaqTable = ({faqs, handleEdit, deleteMutation}) => {
    return (
        <Table>
            <TableHeader>
                <TableRow className="bg-slate-50 hover:bg-slate-50 transition-none border-b border-slate-200">
                    <TableHead className="font-medium text-slate-600 text-xs py-3.5 px-5 w-20 text-center">Order</TableHead>
                    <TableHead className="font-medium text-slate-600 text-xs py-3.5 px-5">Question</TableHead>
                    <TableHead className="font-medium text-slate-600 text-xs py-3.5 px-5 text-right">Actions</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {faqs?.map((faq) => (
                    <TableRow key={faq.id} className="hover:bg-slate-50 border-b border-slate-100 transition-colors">
                        <TableCell className="px-5 py-3.5 text-center">
                            <span className="text-sm text-slate-500">{faq.displayOrder}</span>
                        </TableCell>
                        <TableCell className="px-5 py-3.5">
                            <span className="font-medium text-slate-900">{faq.question}</span>
                        </TableCell>
                        <TableCell className="px-5 py-3.5 text-right">
                            <div className="flex justify-end gap-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="icon-sm"
                                    aria-label={`Edit ${faq.question}`}
                                    className="border-slate-200 text-slate-700 hover:text-blue-600 hover:bg-blue-50"
                                    onClick={() => handleEdit(faq)}
                                >
                                    <Pencil className="w-4 h-4"/>
                                </Button>
                                <AlertAction
                                    onConfirm={() => deleteMutation.mutate(faq.id)}
                                    type={ALERT_TYPE.DELETE}
                                    description="Are you sure you want to delete this FAQ?"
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

export default FaqTable;
