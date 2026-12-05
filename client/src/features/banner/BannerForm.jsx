import {Controller} from "react-hook-form";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {Label} from "@/components/ui/label";
import {Switch} from "@/components/ui/switch";
import {DialogFooter} from "@/components/ui/dialog";
import {ButtonLoading} from "@/components/common/ButtonLoading";
import InputError from "@/components/common/InputError";
import FormField from "@/components/common/FormField";
import {cn} from "@/lib/utils";
import {GLOBAL_ERROR} from "@/utils/ErrorUtils";

const BannerForm = ({register, control, errors, isPending, editingBanner, onSubmit, onCancel}) => {
    return (
        <form onSubmit={onSubmit} className="space-y-4 pt-3">
            <InputError errors={errors} field={GLOBAL_ERROR}/>

            <FormField label="Banner Title" field="title" errors={errors} required labelClassName="text-xs font-medium text-slate-700">
                <Input
                    id="title"
                    {...register("title")}
                    className={cn("h-10 rounded-lg border-slate-200", errors.title && "border-red-500")}
                />
            </FormField>

            <FormField label="Subtitle (Optional)" field="subtitle" errors={errors} labelClassName="text-xs font-medium text-slate-700">
                <Input
                    id="subtitle"
                    {...register("subtitle")}
                    className="h-10 rounded-lg border-slate-200"
                />
            </FormField>

            <FormField label="Image URL" field="imageUrl" errors={errors} required labelClassName="text-xs font-medium text-slate-700">
                <Input
                    id="imageUrl"
                    {...register("imageUrl")}
                    className={cn("h-10 rounded-lg border-slate-200", errors.imageUrl && "border-red-500")}
                />
            </FormField>

            <FormField label="Link URL (Optional)" field="linkUrl" errors={errors} labelClassName="text-xs font-medium text-slate-700">
                <Input
                    id="linkUrl"
                    {...register("linkUrl")}
                    className={cn("h-10 rounded-lg border-slate-200", errors.linkUrl && "border-red-500")}
                />
            </FormField>

            <div className="grid grid-cols-2 gap-4">
                <FormField label="Display Order" field="displayOrder" errors={errors} labelClassName="text-xs font-medium text-slate-700">
                    <Input
                        id="displayOrder"
                        type="number"
                        {...register("displayOrder")}
                        className="h-10 rounded-lg border-slate-200"
                    />
                </FormField>

                <div className="flex items-center space-x-2 pt-7">
                    <Controller
                        name="active"
                        control={control}
                        render={({field}) => (
                            <Switch
                                checked={field.value}
                                onCheckedChange={field.onChange}
                            />
                        )}
                    />
                    <Label className="text-sm font-medium text-slate-700">Active</Label>
                    <InputError errors={errors} field="active"/>
                </div>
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
                        className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg"
                    >
                        {editingBanner ? "Save Changes" : "Create Banner"}
                    </Button>
                )}
            </DialogFooter>
        </form>
    );
};

export default BannerForm;
