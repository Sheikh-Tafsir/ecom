import {UserRoundPlus, Bell, BellOff, Ban, Package, Clock, Headset} from "lucide-react"
import {Link} from "react-router-dom"
import {Badge} from "@/components/ui/badge"
import {CHAT_MEMBER_TYPE, CHAT_STATUS, CHAT_TYPE} from "@/constants/chat.constants"
import {Button} from "@/components/ui/button"
import {Avatar, AvatarFallback, AvatarImage} from "@/components/ui/avatar"
import {cn} from "@/lib/utils"
import {ScrollArea} from "@/components/ui/scroll-area"
import {useMutedChat} from "./hooks/useMutedChat"
import {useUserStore} from "@/store/useUserStore"
import {formatDateAndTime} from "@/utils/DateUtils"

const CHAT_TYPE_LABELS = {
    [CHAT_TYPE.GROUP]: "Group Chat",
    [CHAT_TYPE.SUPPORT]: "Support Ticket",
    [CHAT_TYPE.DELIVERY]: "Order Delivery Chat",
    [CHAT_TYPE.DIRECT]: "Direct Message",
};

const ChatInfo = ({
    chatId,
    name,
    image,
    type,
    status,
    orderId,
    assignedToUser,
    events = [],
    participants,
    handleUserSelectorDialogOpen,
    userIsAdmin = false,
    isOnline,
    presenceMap,
    blockStatus,
    toggleBlock,
    isBlockLoading,
}) => {
    const {isMuted, toggleMute} = useMutedChat(chatId, name);
    const currentUserId = useUserStore((state) => state.user?.id);
    const isSupportChat = type === CHAT_TYPE.SUPPORT;
    const isDeliveryChat = type === CHAT_TYPE.DELIVERY;
    const isGroupChat = type === CHAT_TYPE.GROUP;
    const showAdminSupportOrGroupDetails = isGroupChat || (isSupportChat && userIsAdmin);
    const otherDeliveryParticipant = isDeliveryChat
        ? participants?.find((p) => String(p.id) !== String(currentUserId))
        : null;
    const typeLabel = isSupportChat
        ? (userIsAdmin ? "Support Ticket" : "Help & Support")
        : isDeliveryChat
            ? (userIsAdmin ? "Order Delivery Chat" : "Order Delivery")
            : CHAT_TYPE_LABELS[type] || "Conversation";
    const statusLabel = status === CHAT_STATUS.CLOSED
        ? "Closed"
        : isSupportChat && !userIsAdmin
            ? (assignedToUser?.name ? "Connected" : "In Review")
            : isOnline
                ? "Active"
                : "Open";

    return (
        <div className="flex flex-col h-full bg-white">
            <div className="p-6 flex flex-col items-center border-b border-slate-200">
                <div className="relative mb-3">
                    <Avatar
                        className="h-20 w-20 border border-slate-200">
                        <AvatarImage src={image} alt={name}/>
                        <AvatarFallback
                            className="text-2xl bg-blue-600 text-white font-semibold">
                            {isSupportChat && !image ? <Headset className="w-8 h-8"/> : name?.slice(0, 1)}
                        </AvatarFallback>
                    </Avatar>
                    {isOnline && (
                        <div
                            className="absolute bottom-0.5 right-0.5 w-4 h-4 bg-green-500 border-2 border-white rounded-full"/>
                    )}
                </div>
                <h3 className="text-base font-semibold text-slate-900 mb-1 text-center break-words max-w-full">{name}</h3>
                <p className="text-xs text-slate-500 flex items-center gap-1.5">
                    {typeLabel}
                    <span className="w-1 h-1 bg-slate-300 rounded-full"/>
                    {statusLabel}
                </p>
            </div>

            <ScrollArea className="flex-1">
                <div className="p-5 space-y-5">
                    {orderId && (
                        <Link
                            to={`/orders/${orderId}`}
                            className="flex items-center justify-between p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 hover:bg-blue-50 transition-colors"
                        >
                            <div className="flex items-center gap-2.5 min-w-0">
                                <Package className="w-4 h-4 text-blue-600 shrink-0"/>
                                <div className="min-w-0">
                                    <p className="text-xs font-semibold text-blue-900">Linked Order</p>
                                    <p className="text-[11px] text-blue-700 truncate">#{String(orderId).slice(0, 12)}</p>
                                </div>
                            </div>
                            <span className="text-xs font-medium text-blue-700">View →</span>
                        </Link>
                    )}

                    {showAdminSupportOrGroupDetails ? (
                        <div className="space-y-4">
                            <div className="flex items-center justify-between">
                                <h4 className="text-xs font-medium text-slate-500">Participants ({participants?.length || 0})</h4>
                                {isGroupChat && userIsAdmin && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => handleUserSelectorDialogOpen(participants, null)}
                                        className="h-8 text-blue-600 hover:text-blue-700 hover:bg-blue-50 font-medium text-xs rounded-lg"
                                    >
                                        <UserRoundPlus className="h-3.5 w-3.5 mr-1.5"/>
                                        Add
                                    </Button>
                                )}
                            </div>

                            {isSupportChat && (
                                <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200 text-xs text-slate-600">
                                    <span className="font-medium text-slate-800">Assigned Agent: </span>
                                    {assignedToUser?.name || "Unassigned (Support Queue)"}
                                </div>
                            )}

                            <div className="space-y-1">
                                {participants?.map((participant) => (
                                    <div
                                        className="flex items-center justify-between p-2 rounded-lg hover:bg-slate-50 transition-colors group"
                                        key={participant.id}>
                                        <div className="flex items-center gap-3 min-w-0 flex-1">
                                            <Avatar className="h-8 w-8 shrink-0 border border-slate-200">
                                                <AvatarImage src={participant.image} alt={participant.name}/>
                                                <AvatarFallback
                                                    className="bg-slate-100 text-slate-600 text-xs font-medium">{participant.name?.slice(0, 1)}</AvatarFallback>
                                            </Avatar>
                                            <div className="flex flex-col min-w-0">
                                                <span
                                                    className="text-sm font-medium text-slate-800 truncate">{participant.name}</span>
                                                <span className="text-xs text-slate-500">
                                                    {presenceMap?.[participant.id]?.online ? 'Active now' : 'Offline'}
                                                </span>
                                            </div>
                                        </div>
                                        <Badge className={cn(
                                            "h-5 text-[10px] font-medium px-2 rounded-md border-none shrink-0 ml-2",
                                            participant.role == CHAT_MEMBER_TYPE.ADMIN
                                                ? "bg-amber-100 text-amber-700"
                                                : "bg-blue-100 text-blue-700"
                                        )}>
                                            {participant.role}
                                        </Badge>
                                    </div>
                                ))}
                            </div>

                            {isSupportChat && events?.length > 0 && (
                                <div className="space-y-2 pt-2 border-t border-slate-100">
                                    <h4 className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
                                        <Clock className="w-3.5 h-3.5"/>
                                        Activity Log
                                    </h4>
                                    <div className="space-y-1.5">
                                        {events.slice(-6).map((ev) => (
                                            <div key={ev.id} className="text-[11px] text-slate-600 bg-slate-50 rounded-lg px-2.5 py-2 border border-slate-100">
                                                <span className="font-medium text-slate-800">
                                                    {String(ev.eventType || '').replaceAll('_', ' ')}
                                                </span>
                                                {ev.actorName && <span> by {ev.actorName}</span>}
                                                {ev.targetName && <span> → {ev.targetName}</span>}
                                                <div className="text-[10px] text-slate-400 mt-0.5">
                                                    {formatDateAndTime(ev.createdAt)}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    ) : isSupportChat ? (
                        <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                                <h4 className="text-xs font-semibold text-slate-800">Care Status</h4>
                                <Badge variant="outline" className={cn(
                                    "text-[10px] px-2 py-0 h-5",
                                    status === CHAT_STATUS.CLOSED
                                        ? "border-slate-200 bg-slate-100 text-slate-600"
                                        : assignedToUser?.name
                                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                            : "border-amber-200 bg-amber-50 text-amber-700"
                                )}>
                                    {status === CHAT_STATUS.CLOSED
                                        ? "Closed"
                                        : assignedToUser?.name
                                            ? "Connected"
                                            : "In Review"}
                                </Badge>
                            </div>
                            <p className="text-xs text-slate-600 leading-relaxed">
                                {status === CHAT_STATUS.CLOSED
                                    ? "This conversation has been closed. You can start a new inquiry whenever you need help."
                                    : assignedToUser?.name
                                        ? `You are speaking with ${assignedToUser.name} from Aspire Care.`
                                        : "Your message is with Aspire Care. A specialist will join and respond shortly."}
                            </p>
                        </div>
                    ) : isDeliveryChat ? (
                        otherDeliveryParticipant && (
                            <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200">
                                <h4 className="text-xs font-medium text-slate-500 mb-2.5">Delivery Conversation</h4>
                                <div className="flex items-center gap-3">
                                    <Avatar className="h-9 w-9 shrink-0 border border-slate-200">
                                        <AvatarImage src={otherDeliveryParticipant.image} alt={otherDeliveryParticipant.name}/>
                                        <AvatarFallback className="bg-white text-slate-700 text-xs font-medium">
                                            {otherDeliveryParticipant.name?.slice(0, 1)}
                                        </AvatarFallback>
                                    </Avatar>
                                    <div className="min-w-0">
                                        <p className="text-sm font-medium text-slate-900 truncate">{otherDeliveryParticipant.name}</p>
                                        <p className="text-xs text-slate-500">
                                            {presenceMap?.[otherDeliveryParticipant.id]?.online ? 'Active now' : 'Offline'}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        )
                    ) : (
                        <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
                            <h4 className="text-xs font-medium text-slate-500 mb-2">About</h4>
                            <p className="text-xs text-slate-600 leading-relaxed">
                                This is a private direct conversation with {name}. Messages are delivered over
                                an authenticated session.
                            </p>
                        </div>
                    )}

                    <div className="space-y-2 pt-2 border-t border-slate-100">
                        <h4 className="text-xs font-medium text-slate-500 px-1">Settings</h4>
                        <Button
                            type="button"
                            variant="ghost"
                            disabled={!chatId}
                            onClick={toggleMute}
                            className="w-full justify-start text-xs font-medium text-slate-700 hover:bg-slate-50 rounded-xl px-2 h-10">
                            {isMuted ? (
                                <BellOff className="w-4 h-4 mr-2 text-amber-500"/>
                            ) : (
                                <Bell className="w-4 h-4 mr-2 text-slate-400"/>
                            )}
                            {isMuted ? "Notifications Muted (Unmute)" : "Mute Notifications"}
                        </Button>
                        {!showAdminSupportOrGroupDetails && !isSupportChat && !isDeliveryChat && (
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={toggleBlock}
                                disabled={isBlockLoading}
                                className="w-full justify-start text-xs font-medium text-red-600 hover:bg-red-50 rounded-xl px-2 h-10">
                                <Ban className="w-4 h-4 mr-2"/>
                                {blockStatus?.blockedByMe ? 'Unblock User' : 'Block User'}
                            </Button>
                        )}
                    </div>
                </div>
            </ScrollArea>
        </div>
    )
}

export default ChatInfo