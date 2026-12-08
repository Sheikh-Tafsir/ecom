import {useEffect, useState} from "react";
import {useForm} from "react-hook-form";
import {zodResolver} from "@hookform/resolvers/zod";
import * as z from "zod";
import {HelpCircle, Plus} from "lucide-react";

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
                <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight">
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
                                className="font-medium px-5 h-10 rounded-lg"
                            >
                                <Plus className="w-4 h-4 mr-2"/> Add New FAQ
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="w-[calc(100%-2rem)] sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
                            <DialogHeader>
                                <DialogTitle className="text-lg font-semibold text-slate-900">
                                    {editingFaq ? "Edit FAQ" : "Create New FAQ"}
                                </DialogTitle>
                                <DialogDescription className="text-xs text-slate-500">
                                    {editingFaq
                                        ? "Update the question, answer, and display order."
                                        : "Add a frequently asked question and answer for shoppers."}
                                </DialogDescription>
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
                            <TableHeader>
                                <TableRow className="bg-slate-50 hover:bg-slate-50 transition-none border-b border-slate-200">
                                    <TableHead className="font-medium text-slate-600 text-xs py-3.5 px-5 w-20 text-center">Order</TableHead>
                                    <TableHead className="font-medium text-slate-600 text-xs py-3.5 px-5">Question</TableHead>
                                    <TableHead className="font-medium text-slate-600 text-xs py-3.5 px-5 text-right">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                <TableSkeleton columns={3} rows={4} cellClassName="px-5 py-3.5"/>
                            </TableBody>
                        </Table>
                    ) : faqs.length === 0 ? (
                        <EmptyState
                            variant="inline"
                            icon={HelpCircle}
                            title="No FAQs found"
                            description="Add frequently asked questions for your shoppers."
                            className="py-16 px-4"
                        />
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
