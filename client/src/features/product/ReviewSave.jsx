import {useEffect} from "react";
import {z} from "zod";
import {useParams} from "react-router-dom";
import {Controller, useForm} from "react-hook-form";
import {zodResolver} from "@hookform/resolvers/zod";

import {Card, CardContent, CardFooter, CardHeader, CardTitle} from "@/components/ui/card";
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import FormField from "@/components/common/FormField";
import {Textarea} from "@/components/ui/textarea";
import {Button} from "@/components/ui/button";
import {ButtonLoading} from "@/components/common/ButtonLoading";
import {AlertAction} from "@/components/common/AlertAction";
import {ALERT_TYPE} from "@/constants/app.constants";
import {GLOBAL_ERROR} from "@/utils/ErrorUtils";
import InputError from "@/components/common/InputError";
import {useUserStore} from "@/store/useUserStore";
import {useDeleteReview, useMyProductReview, useSaveReview} from "./hooks/useProductReviews";

const ReviewSchema = z.object({
    rating: z.number().int().min(1).max(5),
    comment: z.string().max(1023, "Comment cannot exceed 1023 characters").optional(),
});

const ReviewSave = () => {
    const {id} = useParams();
    const {user} = useUserStore();

    const {data: myReview} = useMyProductReview(id, user?.id);

    const isEditing = Boolean(myReview?.id);

    const {
        register,
        control,
        handleSubmit,
        reset,
        setError,
        formState: {errors},
    } = useForm({
        resolver: zodResolver(ReviewSchema),
        defaultValues: {
            rating: 5,
            comment: "",
        },
    });

    useEffect(() => {
        reset({
            rating: myReview?.rating || 5,
            comment: myReview?.comment || "",
        });
    }, [myReview, reset]);

    const saveReviewMutation = useSaveReview(id, {setError});
    const deleteReviewMutation = useDeleteReview(id, {
        onSuccess: () => reset({rating: 5, comment: ""}),
    });

    const onSubmit = (data) => {
        saveReviewMutation.mutate({reviewId: myReview?.id, data});
    };

    return (
        <Card className="h-fit border border-slate-200 shadow-sm rounded-xl overflow-hidden bg-white">
            <form onSubmit={handleSubmit(onSubmit)}>
                <CardHeader className="bg-white border-b border-slate-200 px-6 py-4">
                    <CardTitle className="text-base font-semibold text-slate-900">
                        {isEditing ? "Edit Your Review" : "Add Review"}
                    </CardTitle>
                </CardHeader>

                <CardContent className="p-6 space-y-4">
                    <InputError errors={errors} field={GLOBAL_ERROR}/>

                    <FormField label="Rating" field="rating" errors={errors} required>
                        <Controller
                            name="rating"
                            control={control}
                            render={({field}) => (
                                <Select
                                    value={String(field.value)}
                                    onValueChange={(value) => field.onChange(Number(value))}
                                >
                                    <SelectTrigger id="rating" aria-invalid={Boolean(errors.rating)} className="h-10">
                                        <SelectValue placeholder="Select Rating"/>
                                    </SelectTrigger>

                                    <SelectContent>
                                        <SelectGroup>
                                            {[1, 2, 3, 4, 5].map((num) => (
                                                <SelectItem key={num} value={String(num)}>
                                                    {num} Star{num > 1 && "s"}
                                                </SelectItem>
                                            ))}
                                        </SelectGroup>
                                    </SelectContent>
                                </Select>
                            )}
                        />
                    </FormField>

                    <FormField label="Review" field="comment" errors={errors}>
                        <Textarea
                            id="comment"
                            aria-invalid={Boolean(errors.comment)}
                            {...register("comment")}
                            placeholder="Write your review..."
                        />
                    </FormField>
                </CardContent>

                <CardFooter className="bg-slate-50 border-t border-slate-200 px-6 py-4 flex items-center gap-2">
                    {saveReviewMutation.isPending ? (
                        <ButtonLoading className="flex-1"/>
                    ) : (
                        <Button type="submit" className="flex-1">
                            {isEditing ? "Update Review" : "Add Review"}
                        </Button>
                    )}

                    {isEditing && (
                        <AlertAction
                            type={ALERT_TYPE.DELETE}
                            icon={true}
                            title="Delete review?"
                            confirmLabel="Delete"
                            description="Delete your review for this product?"
                            onConfirm={() => myReview?.id && deleteReviewMutation.mutate(myReview.id)}
                        />
                    )}
                </CardFooter>
            </form>
        </Card>
    );
};

export default ReviewSave;
