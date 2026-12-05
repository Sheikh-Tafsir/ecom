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
                <TableRow className="bg-slate-50 border-b border-slate-200">
                    <TableHead className="font-medium text-slate-600 text-xs py-3.5 px-6 w-20 text-center">Order</TableHead>
                    <TableHead className="font-medium text-slate-600 text-xs py-3.5 px-6">Question</TableHead>
                    <TableHead className="font-medium text-slate-600 text-xs py-3.5 px-6 text-right">Actions</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {faqs?.map((faq) => (
                    <TableRow key={faq.id} className="hover:bg-slate-50 border-b border-slate-100 transition-colors">
                        <TableCell className="px-6 py-4 text-center">
                            <span className="text-sm text-slate-500">{faq.displayOrder}</span>
                        </TableCell>
                        <TableCell className="px-6 py-4">
                            <span className="font-medium text-slate-900">{faq.question}</span>
                        </TableCell>
                        <TableCell className="px-6 py-4 text-right">
                            <div className="flex justify-end gap-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    aria-label={`Edit ${faq.question}`}
                                    className="h-9 w-9 text-blue-600 hover:bg-blue-50"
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
