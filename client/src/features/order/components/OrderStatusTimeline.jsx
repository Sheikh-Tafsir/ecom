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
        <Card className="border-slate-100 shadow-xl shadow-slate-200/50 rounded-lg overflow-hidden bg-white">
            <CardHeader className="bg-slate-50/50 border-b border-slate-50 p-8">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-slate-800 rounded-lg text-white">
                        <History className="h-5 w-5"/>
                    </div>
                    <div>
                        <CardTitle className="text-xl font-bold text-slate-800 tracking-tight">
                            Status History
                        </CardTitle>
                        <CardDescription className="text-slate-500 font-medium mt-1">
                            Full audit trail of order updates
                        </CardDescription>
                    </div>
                </div>
            </CardHeader>
            <CardContent className="p-8">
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
