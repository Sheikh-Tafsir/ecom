import {useEffect, useState} from "react";
import {useForm} from "react-hook-form";
import {zodResolver} from "@hookform/resolvers/zod";
import * as z from "zod";
import {HelpCircle, Plus} from "lucide-react";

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
import FaqForm from "./FaqForm";
import FaqTable from "./FaqTable";
import {useFaqMutations, useFaqs} from "./hooks/useFaqs";

const faqSchema = z.object({
    question: z.string().min(1, "Question is required"),
    answer: z.string().min(1, "Answer is required"),
    displayOrder: z.coerce.number().int().nonnegative().default(0),
});

const EMPTY_FAQ = {
    question: "",
    answer: "",
    displayOrder: 0,
};

const FaqManager = () => {
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [editingFaq, setEditingFaq] = useState(null);

    const {register, handleSubmit, reset, setError, formState: {errors}} = useForm({
        resolver: zodResolver(faqSchema),
        defaultValues: EMPTY_FAQ,
    });

    const {data: faqs = [], isLoading: isPageLoading, isError} = useFaqs();

    const handleClose = () => {
        setIsDialogOpen(false);
        setEditingFaq(null);
        reset(EMPTY_FAQ);
    };

    const {saveFaqMutation, deleteFaqMutation} = useFaqMutations({
        setError,
        onSaveSuccess: handleClose,
    });

    useEffect(() => {
        if (isError) {
            toastify(TOAST_TYPE.ERROR, "Failed to load FAQs");
        }
    }, [isError]);

    useEffect(() => {
        if (editingFaq) {
            reset({
                question: editingFaq.question,
                answer: editingFaq.answer,
                displayOrder: editingFaq.displayOrder,
            });
        } else {
            reset(EMPTY_FAQ);
        }
    }, [editingFaq, reset]);

    const onSubmit = (data) => {
        saveFaqMutation.mutate({id: editingFaq?.id, data});
    };

    const handleEdit = (faq) => {
        setEditingFaq(faq);
        setIsDialogOpen(true);
    };

    return (
        <div className="bg-slate-50 min-h-screen">

            <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8 space-y-6">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight flex items-center gap-2.5">
                            <HelpCircle className="w-6 h-6 text-blue-600"/>
                            FAQ Management
                        </h1>
                        <p className="text-sm text-slate-500 mt-1">
                            Maintain helpful customer answers displayed on the storefront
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
                                onClick={() => setEditingFaq(null)}
                                className="bg-blue-600 hover:bg-blue-700 text-white font-medium px-5 h-10 rounded-lg"
                            >
                                <Plus className="w-4 h-4 mr-2"/> Add New FAQ
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="w-[calc(100%-2rem)] sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
                            <DialogHeader>
                                <DialogTitle className="text-lg font-semibold text-slate-900">
                                    {editingFaq ? "Edit FAQ" : "Create New FAQ"}
                                </DialogTitle>
                            </DialogHeader>
                            <FaqForm
                                register={register}
                                errors={errors}
                                isPending={saveFaqMutation.isPending}
                                editingFaq={editingFaq}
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
                                <TableSkeleton columns={3} rows={4} cellClassName="px-6 py-4"/>
                            </TableBody>
                        </Table>
                    ) : faqs.length === 0 ? (
                        <div className="py-16 text-center flex flex-col items-center gap-2 text-slate-500">
                            <div className="w-11 h-11 rounded-lg bg-slate-100 flex items-center justify-center mb-1">
                                <HelpCircle className="w-5 h-5 text-slate-400"/>
                            </div>
                            <p className="text-sm font-medium text-slate-700">No FAQs found</p>
                            <p className="text-xs text-slate-500">Add frequently asked questions for your shoppers</p>
                        </div>
                    ) : (
                        <FaqTable
                            faqs={faqs}
                            handleEdit={handleEdit}
                            deleteMutation={deleteFaqMutation}
                        />
                    )}
                </div>
            </div>
        </div>
    );
};

export default FaqManager;
