import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {Textarea} from "@/components/ui/textarea";
import {DialogFooter} from "@/components/ui/dialog";
import {ButtonLoading} from "@/components/common/ButtonLoading";
import InputError from "@/components/common/InputError";
import FormField from "@/components/common/FormField";
import {cn} from "@/lib/utils";
import {GLOBAL_ERROR} from "@/utils/ErrorUtils";

const FaqForm = ({register, errors, isPending, editingFaq, onSubmit, onCancel}) => {
    return (
        <form onSubmit={onSubmit} className="space-y-4 pt-3">
            <InputError errors={errors} field={GLOBAL_ERROR}/>

            <FormField label="Question" field="question" errors={errors} required labelClassName="text-xs font-medium text-slate-700">
                <Input
                    id="question"
                    {...register("question")}
                    className={cn("h-10 rounded-lg border-slate-200", errors.question && "border-red-500")}
                />
            </FormField>

            <FormField label="Answer" field="answer" errors={errors} required labelClassName="text-xs font-medium text-slate-700">
                <Textarea
                    id="answer"
                    {...register("answer")}
                    className={cn("rounded-lg border-slate-200 h-32", errors.answer && "border-red-500")}
                />
            </FormField>

            <FormField
                label="Display Order"
                field="displayOrder"
                errors={errors}
                labelClassName="text-xs font-medium text-slate-700"
                helperText="Lower numbers appear first"
            >
                <Input
                    id="displayOrder"
                    type="number"
                    {...register("displayOrder")}
                    className="h-10 rounded-lg border-slate-200 w-32"
                />
            </FormField>

            <DialogFooter className="gap-2 pt-2">
                {onCancel && (
                    <Button type="button" variant="outline" onClick={onCancel} className="rounded-lg font-medium">
                        Cancel
                    </Button>
                )}
                {isPending ? (
                    <ButtonLoading className="flex-1 bg-blue-600 rounded-lg"/>
                ) : (
                    <Button
                        type="submit"
                        className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg"
                    >
                        {editingFaq ? "Update FAQ" : "Create FAQ"}
                    </Button>
                )}
            </DialogFooter>
        </form>
    );
};

export default FaqForm;
