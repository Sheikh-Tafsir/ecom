import {History} from "lucide-react";
import {Card, CardContent, CardDescription, CardHeader, CardTitle} from "@/components/ui/card";
import StatusBadge from "@/components/common/StatusBadge";
import {formatDateAndTime} from "@/utils/DateUtils";
import {text} from "@/utils/DisplayUtils";

const OrderStatusTimeline = ({statusHistories = []}) => {
    if (!statusHistories?.length) {
        return null;
    }

    return (
        <Card className="border border-slate-200 shadow-sm rounded-xl overflow-hidden bg-white">
            <CardHeader className="bg-white border-b border-slate-200 px-6 py-4">
                <div className="flex items-center gap-2.5">
                    <History className="h-4 w-4 text-slate-500"/>
                    <div>
                        <CardTitle className="text-base font-semibold text-slate-900">
                            Status History
                        </CardTitle>
                        <CardDescription className="text-xs text-slate-500 mt-0.5">
                            Audit trail of order updates
                        </CardDescription>
                    </div>
                </div>
            </CardHeader>
            <CardContent className="p-6">
                <div className="space-y-4">
                    {statusHistories.map((entry) => (
                        <div key={entry.id} className="flex items-start gap-4 border-l-2 border-blue-200 pl-4 py-1">
                            <div className="flex-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                    {entry.fromStatus && (
                                        <>
                                            <StatusBadge variant="slate">{entry.fromStatus}</StatusBadge>
                                            <span className="text-xs text-slate-400">&rarr;</span>
                                        </>
                                    )}
                                    <StatusBadge variant="blueSoft">{entry.toStatus}</StatusBadge>
                                    <span className="text-xs text-slate-400 ml-auto">
                                        {entry.createdAt ? formatDateAndTime(entry.createdAt) : "-"}
                                    </span>
                                </div>
                                {entry.comment && (
                                    <p className="text-sm text-slate-700 mt-1.5">{entry.comment}</p>
                                )}
                                <p className="text-[11px] text-slate-400 mt-0.5">
                                    Updated by {text(entry.changedByUserName, "System")}
                                </p>
                            </div>
                        </div>
                    ))}
                </div>
            </CardContent>
        </Card>
    );
};

export default OrderStatusTimeline;
