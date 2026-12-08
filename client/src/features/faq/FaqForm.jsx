import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {Textarea} from "@/components/ui/textarea";
import {DialogFooter} from "@/components/ui/dialog";
import {ButtonLoading} from "@/components/common/ButtonLoading";
import InputError from "@/components/common/InputError";
import FormField from "@/components/common/FormField";
import {GLOBAL_ERROR} from "@/utils/ErrorUtils";

const FaqForm = ({register, errors, isPending, editingFaq, onSubmit, onCancel}) => {
    return (
        <form onSubmit={onSubmit} className="space-y-4 pt-3">
            <InputError errors={errors} field={GLOBAL_ERROR}/>

            <FormField label="Question" field="question" errors={errors} required>
                <Input
                    id="question"
                    aria-invalid={Boolean(errors.question)}
                    {...register("question")}
                    className="h-10"
                />
            </FormField>

            <FormField label="Answer" field="answer" errors={errors} required>
                <Textarea
                    id="answer"
                    aria-invalid={Boolean(errors.answer)}
                    {...register("answer")}
                    className="h-32"
                />
            </FormField>

            <FormField
                label="Display Order"
                field="displayOrder"
                errors={errors}
                helperText="Lower numbers appear first"
            >
                <Input
                    id="displayOrder"
                    type="number"
                    aria-invalid={Boolean(errors.displayOrder)}
                    {...register("displayOrder")}
                    className="h-10 w-32"
                />
            </FormField>

            <DialogFooter className="pt-2">
                {onCancel && (
                    <Button
                        type="button"
                        variant="outline"
                        disabled={isPending}
                        onClick={onCancel}
                    >
                        Cancel
                    </Button>
                )}
                {isPending ? (
                    <ButtonLoading className="flex-1"/>
                ) : (
                    <Button type="submit" className="flex-1">
                        {editingFaq ? "Update FAQ" : "Create FAQ"}
                    </Button>
                )}
            </DialogFooter>
        </form>
    );
};

export default FaqForm;
