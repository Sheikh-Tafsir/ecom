import React, {useState} from "react";
import {Pencil, Star, Check, X} from "lucide-react";

import {Avatar, AvatarFallback, AvatarImage} from "@/components/ui/avatar";
import {Button} from "@/components/ui/button";
import {Card, CardContent, CardHeader} from "@/components/ui/card";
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
        <Card className="w-full mb-4">
            <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0">
                        <Avatar className="h-10 w-10 shrink-0">
                            <AvatarImage src={review?.userImage || "/placeholder.svg"} alt={review?.userName}/>
                            <AvatarFallback>
                                {review?.userName?.slice(0, 1) || "U"}
                            </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                            <h3 className="font-semibold text-sm truncate">{review?.userName}</h3>
                            <div className="flex items-center gap-1 mt-1">
                                {[...Array(5)].map((_, i) => (
                                    <Star
                                        key={i}
                                        className={cn(
                                            "h-4 w-4",
                                            i < review?.rating ? "fill-yellow-400 text-yellow-400" : "fill-gray-200 text-gray-200"
                                        )}
                                    />
                                ))}
                                <span className="text-xs text-muted-foreground ml-2">{formatDate(review?.createdAt)}</span>
                            </div>
                        </div>
                    </div>

                    {(canEdit || canDelete) && !isEditing && (
                        <div className="flex items-center gap-2 shrink-0">
                            {canEdit && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    aria-label="Edit review"
                                    onClick={startEditing}
                                    className="text-blue-600 hover:bg-blue-600 hover:text-white"
                                >
                                    <Pencil className="h-4 w-4"/>
                                </Button>
                            )}
                            {canDelete && (
                                <AlertAction
                                    type={ALERT_TYPE.DELETE}
                                    icon={true}
                                    description="Delete this review? This will update the product rating."
                                    onConfirm={() => deleteMutation.mutate()}
                                />
                            )}
                        </div>
                    )}
                </div>
            </CardHeader>

            <CardContent className="pt-0">
                {isEditing ? (
                    <div className="space-y-3">
                        <Select value={String(editRating)} onValueChange={(v) => setEditRating(Number(v))}>
                            <SelectTrigger className="w-40">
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

                        <Textarea
                            value={editComment}
                            onChange={(e) => setEditComment(e.target.value)}
                            maxLength={1023}
                            placeholder="Update your review..."
                        />

                        <div className="flex justify-end gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setIsEditing(false)}
                            >
                                <X className="h-4 w-4 mr-1"/>
                                Cancel
                            </Button>
                            {updateMutation.isPending ? (
                                <ButtonLoading/>
                            ) : (
                                <Button
                                    type="button"
                                    size="sm"
                                    className="bg-blue-600 hover:bg-blue-700"
                                    onClick={() => updateMutation.mutate({
                                        reviewId: review.id,
                                        payload: {rating: Number(editRating), comment: editComment},
                                    })}
                                >
                                    <Check className="h-4 w-4 mr-1"/>
                                    Save
                                </Button>
                            )}
                        </div>
                    </div>
                ) : (
                    <p className="text-muted-foreground leading-relaxed break-words">{review?.comment}</p>
                )}
            </CardContent>
        </Card>
    );
};

export default React.memo(ReviewCard);
