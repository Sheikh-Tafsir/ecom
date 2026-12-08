import {Controller} from "react-hook-form";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {Label} from "@/components/ui/label";
import {Switch} from "@/components/ui/switch";
import {DialogFooter} from "@/components/ui/dialog";
import {ButtonLoading} from "@/components/common/ButtonLoading";
import InputError from "@/components/common/InputError";
import FormField from "@/components/common/FormField";
import {GLOBAL_ERROR} from "@/utils/ErrorUtils";

const BannerForm = ({register, control, errors, isPending, editingBanner, onSubmit, onCancel}) => {
    return (
        <form onSubmit={onSubmit} className="space-y-4 pt-3">
            <InputError errors={errors} field={GLOBAL_ERROR}/>

            <FormField label="Banner Title" field="title" errors={errors} required>
                <Input
                    id="title"
                    aria-invalid={Boolean(errors.title)}
                    {...register("title")}
                    className="h-10"
                />
            </FormField>

            <FormField label="Subtitle (Optional)" field="subtitle" errors={errors}>
                <Input
                    id="subtitle"
                    aria-invalid={Boolean(errors.subtitle)}
                    {...register("subtitle")}
                    className="h-10"
                />
            </FormField>

            <FormField label="Image URL" field="imageUrl" errors={errors} required>
                <Input
                    id="imageUrl"
                    aria-invalid={Boolean(errors.imageUrl)}
                    {...register("imageUrl")}
                    className="h-10"
                />
            </FormField>

            <FormField label="Link URL (Optional)" field="linkUrl" errors={errors}>
                <Input
                    id="linkUrl"
                    aria-invalid={Boolean(errors.linkUrl)}
                    {...register("linkUrl")}
                    className="h-10"
                />
            </FormField>

            <div className="grid grid-cols-2 gap-4">
                <FormField label="Display Order" field="displayOrder" errors={errors}>
                    <Input
                        id="displayOrder"
                        type="number"
                        aria-invalid={Boolean(errors.displayOrder)}
                        {...register("displayOrder")}
                        className="h-10"
                    />
                </FormField>

                <div className="flex items-center space-x-2 pt-7">
                    <Controller
                        name="active"
                        control={control}
                        render={({field}) => (
                            <Switch
                                id="active"
                                checked={field.value}
                                onCheckedChange={field.onChange}
                            />
                        )}
                    />
                    <Label htmlFor="active" className="text-xs font-medium text-slate-700">Active</Label>
                    <InputError errors={errors} field="active"/>
                </div>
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
                        {editingBanner ? "Save Changes" : "Create Banner"}
                    </Button>
                )}
            </DialogFooter>
        </form>
    );
};

export default BannerForm;
