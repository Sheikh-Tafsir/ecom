import {Controller, useWatch} from "react-hook-form";
import ReactQuill from "react-quill";
import "react-quill/dist/quill.snow.css";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {DialogFooter} from "@/components/ui/dialog";
import {ButtonLoading} from "@/components/common/ButtonLoading";
import InputError from "@/components/common/InputError";
import FormField from "@/components/common/FormField";
import {cn} from "@/lib/utils";
import {GLOBAL_ERROR} from "@/utils/ErrorUtils";
import {BLOG_STATUS} from "@/constants/blog.constants";

const modules = {
    toolbar: [
        [{header: [1, 2, 3, false]}],
        ["bold", "italic", "underline", "strike", "blockquote"],
        [{list: "ordered"}, {list: "bullet"}, {indent: "-1"}, {indent: "+1"}],
        ["link", "clean"],
    ],
};

const BlogForm = ({register, control, errors, isPending, editingPost, onSubmit, onCancel}) => {
    const currentStatus = useWatch({control, name: "status", defaultValue: BLOG_STATUS.DRAFT});
    return (
        <form onSubmit={onSubmit} className="space-y-5 pt-3">
            <InputError errors={errors} field={GLOBAL_ERROR}/>

            <FormField label="Post Title" field="title" errors={errors} required>
                <Input
                    id="title"
                    aria-invalid={Boolean(errors.title)}
                    {...register("title")}
                    className="h-10"
                />
            </FormField>

            <FormField label="Content (Visual Editor)" field="content" errors={errors} required>
                <div
                    className={cn(
                        "rounded-lg border border-slate-200 bg-white overflow-hidden [&_.ql-container]:min-h-[280px] [&_.ql-editor]:min-h-[280px]",
                        errors.content && "border-red-500"
                    )}
                >
                    <Controller
                        name="content"
                        control={control}
                        render={({field}) => (
                            <ReactQuill
                                theme="snow"
                                value={field.value}
                                onChange={field.onChange}
                                modules={modules}
                                className="bg-white"
                                placeholder="Write your article here..."
                            />
                        )}
                    />
                </div>
            </FormField>

            <div className="grid md:grid-cols-3 gap-5">
                <FormField label="Author" field="author" errors={errors}>
                    <Input
                        id="author"
                        aria-invalid={Boolean(errors.author)}
                        {...register("author")}
                        className="h-10"
                    />
                </FormField>
                <FormField label="Image URL" field="imageUrl" errors={errors}>
                    <Input
                        id="imageUrl"
                        aria-invalid={Boolean(errors.imageUrl)}
                        {...register("imageUrl")}
                        className="h-10"
                    />
                </FormField>
                <FormField label="Status" field="status" errors={errors}>
                    <Controller
                        name="status"
                        control={control}
                        render={({field}) => (
                            <Select onValueChange={field.onChange} value={field.value}>
                                <SelectTrigger aria-invalid={Boolean(errors.status)} className="h-10">
                                    <SelectValue/>
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value={BLOG_STATUS.DRAFT}>DRAFT</SelectItem>
                                    <SelectItem value={BLOG_STATUS.PUBLISHED}>PUBLISHED</SelectItem>
                                </SelectContent>
                            </Select>
                        )}
                    />
                </FormField>
            </div>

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
                        {editingPost
                            ? "Update Post"
                            : currentStatus === BLOG_STATUS.PUBLISHED
                                ? "Publish Post"
                                : "Save Draft"}
                    </Button>
                )}
            </DialogFooter>
        </form>
    );
};

export default BlogForm;
