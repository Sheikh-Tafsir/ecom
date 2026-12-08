import React, {useState} from "react";
import {Pencil, Star, Check, X} from "lucide-react";

import {Button} from "@/components/ui/button";
import {Card, CardContent, CardHeader} from "@/components/ui/card";
import {Label} from "@/components/ui/label";
import {Textarea} from "@/components/ui/textarea";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {AlertAction} from "@/components/common/AlertAction";
import {ButtonLoading} from "@/components/common/ButtonLoading";
import UserAvatar from "@/components/common/UserAvatar";
import {cn} from "@/lib/utils";
import {useUserStore} from "@/store/useUserStore";
import {isAdmin} from "@/utils/AuthUtils";
import {formatDate} from "@/utils/DateUtils";
import {ALERT_TYPE} from "@/constants/app.constants";
import {useDeleteReview, useUpdateReview} from "./hooks/useProductReviews";

const ReviewCard = ({review, productId}) => {
    const user = useUserStore((state) => state.user);

    const [isEditing, setIsEditing] = useState(false);
    const [editRating, setEditRating] = useState(review?.rating || 5);
    const [editComment, setEditComment] = useState(review?.comment || "");

    const canEdit = Boolean(user?.id && review?.userId && String(user.id) === String(review.userId));
    const canDelete = canEdit || isAdmin(user);

    const updateMutation = useUpdateReview(productId, {
        onSuccess: () => setIsEditing(false),
    });

    const deleteMutation = useDeleteReview(productId);

    const startEditing = () => {
        setEditRating(review?.rating || 5);
        setEditComment(review?.comment || "");
        setIsEditing(true);
    };

    return (
        <Card className="w-full mb-4 border border-slate-200 shadow-sm rounded-xl bg-white overflow-hidden">
            <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                        <UserAvatar
                            name={review?.userName}
                            image={review?.userImage}
                            size="lg"
                        />
                        <div className="flex-1 min-w-0">
                            <h3 className="font-semibold text-sm text-slate-900 truncate">{review?.userName}</h3>
                            <div className="flex items-center gap-1 mt-1">
                                {[...Array(5)].map((_, i) => (
                                    <Star
                                        key={i}
                                        className={cn(
                                            "h-4 w-4",
                                            i < review?.rating ? "fill-amber-400 text-amber-400" : "fill-slate-200 text-slate-200"
                                        )}
                                    />
                                ))}
                                <span className="text-xs text-slate-500 ml-2">{formatDate(review?.createdAt)}</span>
                            </div>
                        </div>
                    </div>

                    {(canEdit || canDelete) && !isEditing && (
                        <div className="flex items-center gap-2 shrink-0">
                            {canEdit && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="icon-sm"
                                    aria-label="Edit review"
                                    onClick={startEditing}
                                    className="border-slate-200 text-slate-700 hover:text-blue-600 hover:bg-blue-50"
                                >
                                    <Pencil className="h-4 w-4"/>
                                </Button>
                            )}
                            {canDelete && (
                                <AlertAction
                                    type={ALERT_TYPE.DELETE}
                                    icon={true}
                                    title="Delete review?"
                                    confirmLabel="Delete"
                                    description="Delete this review? This will update the product rating."
                                    onConfirm={() => review?.id && deleteMutation.mutate(review.id)}
                                />
                            )}
                        </div>
                    )}
                </div>
            </CardHeader>

            <CardContent className="pt-0">
                {isEditing ? (
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            updateMutation.mutate({
                                reviewId: review.id,
                                payload: {rating: Number(editRating), comment: editComment},
                            });
                        }}
                        className="space-y-4"
                    >
                        <div className="space-y-1.5">
                            <Label className="text-xs font-medium text-slate-700">
                                Rating
                            </Label>
                            <Select value={String(editRating)} onValueChange={(v) => setEditRating(Number(v))}>
                                <SelectTrigger className="w-40 h-10">
                                    <SelectValue placeholder="Rating"/>
                                </SelectTrigger>
                                <SelectContent>
                                    {[1, 2, 3, 4, 5].map((n) => (
                                        <SelectItem key={n} value={String(n)}>
                                            {n} Star{n > 1 ? "s" : ""}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor={`edit-comment-${review?.id}`} className="text-xs font-medium text-slate-700">
                                Review
                            </Label>
                            <Textarea
                                id={`edit-comment-${review?.id}`}
                                value={editComment}
                                onChange={(e) => setEditComment(e.target.value)}
                                maxLength={1023}
                                placeholder="Update your review..."
                            />
                        </div>

                        <div className="flex justify-end gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={updateMutation.isPending}
                                onClick={() => setIsEditing(false)}
                            >
                                <X className="h-4 w-4 mr-1"/>
                                Cancel
                            </Button>
                            {updateMutation.isPending ? (
                                <ButtonLoading size="sm"/>
                            ) : (
                                <Button type="submit" size="sm">
                                    <Check className="h-4 w-4 mr-1"/>
                                    Save
                                </Button>
                            )}
                        </div>
                    </form>
                ) : (
                    <p className="text-sm text-slate-600 leading-relaxed break-words">{review?.comment}</p>
                )}
            </CardContent>
        </Card>
    );
};

export default React.memo(ReviewCard);
