import React, {useState} from 'react'
import {Link, useParams} from 'react-router-dom';

import {cn} from "@/lib/utils"
import {Button} from "@/components/ui/button"
import {ScrollArea} from "@/components/ui/scroll-area"
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {EllipsisVertical, Headset, Package, Trash2, Truck, Users} from 'lucide-react'
import {Avatar, AvatarFallback, AvatarImage} from "@/components/ui/avatar"
import {Badge} from "@/components/ui/badge"
import {getLastMessageTime} from '@/utils/DateUtils';
import {CHAT_STATUS, CHAT_TYPE} from "@/constants/chat.constants";
import {useUserStore} from '@/store/useUserStore';
import {useDeleteChat} from './hooks/useDeleteChat';

const ChatList = ({chats, handleUserSelectorDialogOpen, isOnline, userIsAdmin = false, userIsDelivery = false}) => {
    const {id} = useParams();
    const {user} = useUserStore();
    const buttonOptions = userIsAdmin
        ? ["All", "Support", "Team", "Unread"]
        : userIsDelivery
            ? ["All", "Delivery", "Team", "Unread"]
            : ["All", "Support", "Delivery", "Unread"];
    const [selectedOption, setSelectedOption] = useState("All");
    const [chatToDelete, setChatToDelete] = useState(null);

    const deleteChatMutation = useDeleteChat({
        onSuccess: () => setChatToDelete(null),
    });

    const filteredChats = (Array.isArray(chats) ? chats : []).filter(chat => {
        if (selectedOption === "Support") {
            return chat.type === CHAT_TYPE.SUPPORT;
        }
        if (selectedOption === "Delivery") {
            return chat.type === CHAT_TYPE.DELIVERY;
        }
        if (selectedOption === "Team") {
            return chat.type === CHAT_TYPE.DIRECT || chat.type === CHAT_TYPE.GROUP;
        }
        if (selectedOption === "Unread") {
            return chat.unreadMessage != 0;
        }
        return true;
    });

    return (
        <div className="flex flex-col h-full">
            <div className="flex gap-1.5 mb-4 px-2">
                {buttonOptions.map((option) => (
                    <Button
                        key={option}
                        type="button"
                        variant={selectedOption == option ? "default" : "ghost"}
                        size="sm"
                        onClick={() => setSelectedOption(option)}
                        className={cn(
                            "flex-1 text-xs px-2 transition-all duration-200",
                            selectedOption == option ? "bg-blue-600 hover:bg-blue-700 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100"
                        )}
                    >
                        {option}
                    </Button>
                ))}
            </div>
            <ScrollArea className="flex-1">
                <div className="flex flex-col gap-0 px-2 pb-4">
                    {filteredChats?.length > 0 ? (
                        filteredChats.map((chat) => {
                            const canShowMenu =
                                chat.type === CHAT_TYPE.DIRECT || chat.type === CHAT_TYPE.GROUP;
                            return (
                            <div
                                key={chat.id}
                                className={cn(
                                    "group flex items-center gap-3 p-3 mb-1 rounded-xl transition-all duration-200 cursor-pointer relative",
                                    chat.id == id
                                        ? "bg-blue-50 text-blue-900 shadow-sm"
                                        : "hover:bg-slate-50 text-slate-700"
                                )}
                            >
                                {chat.id == id && <div
                                    className="absolute left-0 top-1/4 bottom-1/4 w-1 bg-blue-600 rounded-r-full"/>}

                                <Link
                                    to={`/chats/${chat.id}`}
                                    className='flex-1 flex gap-3 min-w-0'
                                >
                                    <div className="relative flex-shrink-0">
                                        <Avatar className="h-12 w-12 border-2 border-white shadow-sm">
                                            <AvatarImage src={chat.image} alt={chat.name}/>
                                            <AvatarFallback
                                                className={cn(
                                                    "text-white font-medium",
                                                    chat.type === CHAT_TYPE.SUPPORT
                                                        ? "bg-gradient-to-br from-amber-500 to-orange-600"
                                                        : chat.type === CHAT_TYPE.DELIVERY
                                                            ? "bg-gradient-to-br from-emerald-500 to-teal-600"
                                                            : "bg-gradient-to-br from-blue-500 to-blue-600"
                                                )}>
                                                {chat.type === CHAT_TYPE.SUPPORT
                                                    ? <Headset className="w-5 h-5"/>
                                                    : chat.type === CHAT_TYPE.DELIVERY
                                                        ? <Truck className="w-5 h-5"/>
                                                        : chat.name?.slice(0, 1)}
                                            </AvatarFallback>
                                        </Avatar>
                                        {chat.otherUserId && isOnline?.(chat.otherUserId) && (
                                            <div
                                                className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-white rounded-full"/>
                                        )}
                                    </div>

                                    <div className="flex-1 min-w-0 py-0.5">
                                        <div className="flex items-center justify-between mb-0.5 gap-1">
                                            <h3 className={cn(
                                                "font-semibold truncate text-sm",
                                                chat.unreadMessage > 0 ? "text-slate-900" : "text-slate-700"
                                            )}>
                                                {chat.name}
                                            </h3>
                                            <span className={cn(
                                                "text-[10px] whitespace-nowrap ml-1 font-medium",
                                                chat.id == id ? "text-blue-500" : "text-slate-400"
                                            )}>
                                                {getLastMessageTime(chat.lastSent)}
                                            </span>
                                        </div>

                                        <div className="flex items-center justify-between gap-2">
                                            <p className={cn(
                                                "text-xs truncate flex-1",
                                                chat.unreadMessage > 0 ? "text-slate-900 font-medium" : "text-slate-500"
                                            )}>
                                                {chat.lastSenderId == user?.id ? `You: ${chat.lastMessage}` : chat.lastMessage || "No messages yet"}
                                            </p>

                                            {chat.unreadMessage > 0 && chat.lastSenderId != user?.id && (
                                                <span
                                                    className="flex items-center justify-center bg-blue-600 text-white text-[10px] font-bold h-4 min-w-4 px-1 shrink-0 rounded-full">
                                                    {chat.unreadMessage}
                                                </span>
                                            )}
                                        </div>

                                        {(chat.type === CHAT_TYPE.SUPPORT || chat.type === CHAT_TYPE.DELIVERY || chat.status === CHAT_STATUS.CLOSED) && (
                                            <div className="flex flex-wrap items-center gap-1 mt-1.5">
                                                {chat.type === CHAT_TYPE.SUPPORT && (
                                                    <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 border-amber-200 bg-amber-50 text-amber-800">
                                                        Support
                                                    </Badge>
                                                )}
                                                {chat.type === CHAT_TYPE.DELIVERY && (
                                                    <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 border-emerald-200 bg-emerald-50 text-emerald-800">
                                                        Delivery
                                                    </Badge>
                                                )}
                                                {chat.orderId && (
                                                    <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 border-slate-200 text-slate-600">
                                                        <Package className="w-2.5 h-2.5 mr-0.5"/>
                                                        #{String(chat.orderId).slice(0, 6)}
                                                    </Badge>
                                                )}
                                                {chat.status === CHAT_STATUS.CLOSED && (
                                                    <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 border-slate-200 bg-slate-100 text-slate-600">
                                                        Closed
                                                    </Badge>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </Link>

                                {canShowMenu && (
                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <Button type="button" variant="ghost" size="icon"
                                                    className="h-8 w-8 rounded-full opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity duration-200">
                                                <EllipsisVertical className="h-4 w-4 text-slate-400"/>
                                            </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="end" className="w-48">
                                            {userIsAdmin && chat.type === CHAT_TYPE.DIRECT && (
                                                <DropdownMenuItem
                                                    onClick={() => handleUserSelectorDialogOpen([], chat.otherUserId)}>
                                                    <Users className="mr-2 h-4 w-4"/>
                                                    <span>Create group chat</span>
                                                </DropdownMenuItem>
                                            )}
                                            <DropdownMenuItem
                                                className="text-red-600 focus:text-red-600"
                                                onSelect={() => setChatToDelete(chat)}
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setChatToDelete(chat);
                                                }}
                                            >
                                                <Trash2 className="mr-2 h-4 w-4"/>
                                                <span>Delete chat</span>
                                            </DropdownMenuItem>
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                )}
                            </div>
                        );})
                    ) : (
                        <div className='flex flex-col items-center justify-center py-10 px-4 text-center'>
                            <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mb-3">
                                <Users className="h-6 w-6 text-slate-400"/>
                            </div>
                            <p className="text-sm text-slate-500 font-medium">No conversations found</p>
                            <p className="text-xs text-slate-400 mt-1">
                                {userIsAdmin
                                    ? 'Check the Support Inbox or start a conversation'
                                    : userIsDelivery
                                        ? 'Message team members above or open a delivery chat from Orders'
                                        : 'Use Aspire Care or open a delivery chat from Orders'}
                            </p>
                        </div>
                    )}
                </div>
            </ScrollArea>

            <AlertDialog open={!!chatToDelete} onOpenChange={(open) => !open && setChatToDelete(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Delete conversation?</AlertDialogTitle>
                        <AlertDialogDescription>
                            This will remove &ldquo;{chatToDelete?.name || 'this chat'}&rdquo; from your conversation list.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={deleteChatMutation.isPending}>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            className="bg-red-600 hover:bg-red-700"
                            disabled={deleteChatMutation.isPending}
                            onClick={() => chatToDelete?.id && deleteChatMutation.mutate(chatToDelete.id)}
                        >
                            {deleteChatMutation.isPending ? "Removing..." : "Delete"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    )
}

export default React.memo(ChatList)