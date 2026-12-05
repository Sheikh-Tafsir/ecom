import {Controller} from "react-hook-form";
import ReactQuill from "react-quill";
import "react-quill/dist/quill.snow.css";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {Label} from "@/components/ui/label";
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
    return (
        <form onSubmit={onSubmit} className="space-y-5 pt-3">
            <InputError errors={errors} field={GLOBAL_ERROR}/>

            <FormField label="Post Title" field="title" errors={errors} required labelClassName="text-xs font-medium text-slate-700">
                <Input
                    id="title"
                    {...register("title")}
                    className={cn("h-10 rounded-lg border-slate-200", errors.title && "border-red-500")}
                />
            </FormField>

            <div className="space-y-2">
                <Label className="text-xs font-medium text-slate-700 mb-1.5 block">
                    Content (Visual Editor) <span className="text-red-600">*</span>
                </Label>
                <div className="rounded-lg border border-slate-200 bg-white overflow-hidden [&_.ql-container]:min-h-[280px] [&_.ql-editor]:min-h-[280px]">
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
                <InputError errors={errors} field="content"/>
            </div>

            <div className="grid md:grid-cols-3 gap-5">
                <FormField label="Author" field="author" errors={errors} labelClassName="text-xs font-medium text-slate-700">
                    <Input
                        id="author"
                        {...register("author")}
                        className="h-10 rounded-lg border-slate-200"
                    />
                </FormField>
                <FormField label="Image URL" field="imageUrl" errors={errors} labelClassName="text-xs font-medium text-slate-700">
                    <Input
                        id="imageUrl"
                        {...register("imageUrl")}
                        className={cn("h-10 rounded-lg border-slate-200", errors.imageUrl && "border-red-500")}
                    />
                </FormField>
                <FormField label="Status" field="status" errors={errors} labelClassName="text-xs font-medium text-slate-700">
                    <Controller
                        name="status"
                        control={control}
                        render={({field}) => (
                            <Select onValueChange={field.onChange} value={field.value}>
                                <SelectTrigger className="h-10 rounded-lg border-slate-200">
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
                        className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg h-10"
                    >
                        {editingPost ? "Update Post" : "Publish Post"}
                    </Button>
                )}
            </DialogFooter>
        </form>
    );
};

export default BlogForm;
