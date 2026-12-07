import React, {useState, useEffect, useRef, useMemo} from 'react';

import {Button} from "@/components/ui/button"
import {Badge} from "@/components/ui/badge"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import {ScrollArea} from "@/components/ui/scroll-area"
import {Send, ChevronLeft, Loader2, Headset, Lock, Package, RotateCcw, Truck, UserCheck, XCircle} from 'lucide-react'
import {Link} from 'react-router-dom';
import {Avatar, AvatarFallback, AvatarImage} from "@/components/ui/avatar"
import ImageInputInplace from '@/components/common/ImageInputInplace';
import {CHAT_STATUS, CHAT_TYPE, CONTENT_TYPE} from "@/constants/chat.constants";
import {PERMISSION} from "@/constants/auth.constants";
import {hasPermission} from "@/utils/AuthUtils";
import ChatInfo from './ChatInfo';
import {useUserStore} from '@/store/useUserStore';
import {useInView} from 'react-intersection-observer';

import {format, isSameDay, isYesterday} from 'date-fns';
import {cn} from "@/lib/utils";

const ORDER_PATH_SPLIT_REGEX = /(\/orders\/[0-9a-fA-F-]+)/g;
const ORDER_PATH_EXACT_REGEX = /^\/orders\/[0-9a-fA-F-]+$/;

const renderSystemMessageContent = (content) => {
    const raw = String(content ?? '');
    if (!raw) return null;

    return raw.split(ORDER_PATH_SPLIT_REGEX).map((part, index) => {
        if (ORDER_PATH_EXACT_REGEX.test(part)) {
            return (
                <Link
                    key={`${part}-${index}`}
                    to={part}
                    className="text-blue-600 hover:underline font-medium"
                >
                    {part}
                </Link>
            );
        }
        return <React.Fragment key={index}>{part}</React.Fragment>;
    });
};

const ChatMessages = ({
                          onSendMessage,
                          chat,
                          handleUserSelectorDialogOpen,
                          isMobileView,
                          fetchNextPage,
                          hasNextPage,
                          isFetchingNextPage,
                          isOnline,
                          lastSeenAt,
                          presenceMap,
                          getTypingUsers,
                          emitTyping,
                          blockStatus,
                          toggleBlock,
                          isBlockLoading,
                          isSending,
                          userIsAdmin = false,
                          adminStaff = [],
                          supportActions = {},
                          onOpenSupport,
                          isOpeningSupport = false,
                          onSwitchToSupportInbox,
                      }) => {

    const {user} = useUserStore();
    const messagesEndRef = useRef(null);
    const scrollAreaRef = useRef(null);
    const [newMessage, setNewMessage] = useState('');
    const [newImage, setNewImage] = useState(null);

    const {ref: topSentinelRef, inView: isTopVisible} = useInView({
        threshold: 0,
    });

    // Infinite scroll trigger
    useEffect(() => {
        if (isTopVisible && hasNextPage && !isFetchingNextPage) {
            fetchNextPage();
        }
    }, [isTopVisible, hasNextPage, isFetchingNextPage, fetchNextPage]);

    // Scroll to bottom logic
    const lastMessageId = chat?.messages?.[chat.messages.length - 1]?.id;
    const prevLastMessageId = useRef(lastMessageId);
    const isInitialLoad = useRef(true);

    useEffect(() => {
        if (!chat?.id) {
            isInitialLoad.current = true;
            return;
        }

        const shouldScrollToBottom =
            isInitialLoad.current ||
            (lastMessageId !== prevLastMessageId.current && !isFetchingNextPage);

        if (shouldScrollToBottom) {
            messagesEndRef.current?.scrollIntoView({
                behavior: isInitialLoad.current ? 'auto' : 'smooth'
            });
            isInitialLoad.current = false;
        }

        prevLastMessageId.current = lastMessageId;
    }, [lastMessageId, isFetchingNextPage, chat?.id]);

    const participantsMap = useMemo(() => {
        const map = new Map();
        chat?.participants?.forEach(p => {
            if (p?.id) map.set(p.id, p);
        });
        return map;
    }, [chat?.participants]);

    // Derive otherUserId for direct, delivery, and support threads
    const otherUserId = useMemo(() => {
        if (chat?.otherUserId) return chat.otherUserId;
        if (![CHAT_TYPE.DIRECT, CHAT_TYPE.DELIVERY].includes(chat?.type) || !chat?.participants) return null;
        const other = chat.participants.find(p => String(p.id) !== String(user?.id));
        return other?.id || null;
    }, [chat?.otherUserId, chat?.type, chat?.participants, user?.id]);

    const isClosed = chat?.status === CHAT_STATUS.CLOSED;
    const isSupportChat = chat?.type === CHAT_TYPE.SUPPORT;
    const isDeliveryChat = chat?.type === CHAT_TYPE.DELIVERY;
    const userIsDelivery = hasPermission(user, PERMISSION.DELIVERY_MAN_ACCESS) && !userIsAdmin;
    const isSupportAssignedToMe = Boolean(chat?.assignedTo && String(chat.assignedTo) === String(user?.id));
    const isSupportAdminReadOnlyLock = isSupportChat && userIsAdmin && !isClosed && !isSupportAssignedToMe;
    const canShowHeaderPresence = Boolean(otherUserId && (chat?.type === CHAT_TYPE.DIRECT || isDeliveryChat || isSupportChat));

    const formatLastSeen = (isoString) => {
        if (!isoString) return '';
        const date = new Date(isoString);
        const now = new Date();
        const diffMs = now - date;
        const diffMin = Math.floor(diffMs / 60000);
        if (diffMin < 1) return 'just now';
        if (diffMin < 60) return `${diffMin}m ago`;
        const diffHours = Math.floor(diffMin / 60);
        if (diffHours < 24) return `${diffHours}h ago`;
        return format(date, 'MMM d');
    };

    const handleSendMessage = (e) => {
        e.preventDefault();

        if (!newMessage.trim() && !newImage) return;

        onSendMessage(newMessage, newImage);
        setNewMessage('');
        setNewImage(null);
    };

    const renderDateSeparator = (date) => {
        const now = new Date();
        const messageDate = new Date(date);
        let label = format(messageDate, 'MMMM d, yyyy');

        if (isSameDay(messageDate, now)) label = 'Today';
        else if (isYesterday(messageDate, now)) label = 'Yesterday';

        return (
            <div className="flex justify-center my-6">
        <span
            className="bg-slate-100 text-slate-500 text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wider shadow-sm">
          {label}
        </span>
            </div>
        );
    };

    const renderMessage = (message, index, allMessages) => {
        if (!message) return null;

        const prevMessage = allMessages[index - 1];
        const showDateSeparator = Boolean(
            message.createdAt &&
            (index == 0 || !prevMessage?.createdAt || !isSameDay(new Date(prevMessage.createdAt), new Date(message.createdAt)))
        );

        if (message.contentType === CONTENT_TYPE.SYSTEM) {
            return (
                <div key={message.id || index} className="flex flex-col">
                    {showDateSeparator ? renderDateSeparator(message.createdAt) : null}
                    <div className="flex justify-center my-2">
                        <div className="bg-slate-100 border border-slate-200 text-slate-700 text-xs px-4 py-2 rounded-xl text-center max-w-[85%] shadow-xs">
                            <p className="leading-relaxed whitespace-pre-wrap break-words">
                                {renderSystemMessageContent(message.content)}
                            </p>
                            <div className="mt-1 text-[10px] text-slate-400">
                                {message.createdAt ? format(new Date(message.createdAt), 'HH:mm') : '-'}
                            </div>
                        </div>
                    </div>
                </div>
            );
        }

        const isMe = message.senderId == user?.id;
        const isFirstInGroup =
            !prevMessage ||
            prevMessage.contentType === CONTENT_TYPE.SYSTEM ||
            prevMessage.senderId != message.senderId ||
            (prevMessage.createdAt && message.createdAt && !isSameDay(new Date(prevMessage.createdAt), new Date(message.createdAt)));

        const sender = participantsMap.get(message.senderId) || (message.senderName ? {
            id: message.senderId,
            name: message.senderName,
            image: message.senderImage || null,
        } : null);

        return (
            <div key={message.id || index} className="flex flex-col">
                {showDateSeparator ? renderDateSeparator(message.createdAt) : null}
                <div className={cn(
                    "flex items-end gap-2 mb-1",
                    isMe ? "flex-row-reverse" : "flex-row"
                )}>
                    {!isMe && (
                        <div className="w-8 flex-shrink-0">
                            {isFirstInGroup ? (
                                <Avatar className="h-8 w-8">
                                    <AvatarImage src={sender?.image} alt={sender?.name}/>
                                    <AvatarFallback
                                        className="text-[10px] bg-slate-200">{sender?.name?.slice(0, 1)}</AvatarFallback>
                                </Avatar>
                            ) : <div className="w-8"/>}
                        </div>
                    )}

                    <div className={cn(
                        "max-w-[70%] min-w-0 flex flex-col",
                        isMe ? "items-end" : "items-start"
                    )}>
                        {isFirstInGroup && !isMe && [CHAT_TYPE.GROUP, CHAT_TYPE.SUPPORT, CHAT_TYPE.DELIVERY].includes(chat?.type) && (
                            <span className="text-[10px] font-semibold text-slate-500 ml-1 mb-1">
                {sender?.name || 'Unknown'}
              </span>
                        )}

                        <div className={cn(
                            "relative max-w-full px-4 pt-2 pb-1 text-sm shadow-sm",
                            isMe
                                ? "bg-blue-600 text-white rounded-2xl rounded-br-none"
                                : "bg-white text-slate-800 border border-slate-100 rounded-2xl rounded-bl-none"
                        )}>
                            {message.contentType == CONTENT_TYPE.TEXT ? (
                                <p className="leading-relaxed whitespace-pre-wrap break-words">{message.content}</p>
                            ) : message.contentType == CONTENT_TYPE.IMAGE ? (
                                <div className="rounded-lg overflow-hidden my-1 border border-slate-100/10">
                                    <img src={message.content} className="max-w-full h-auto object-cover max-h-80"
                                         alt="Sent image"/>
                                </div>
                            ) : null}

                            <div className={cn(
                                "mt-[-5px] text-[9px] opacity-70 flex justify-end items-center",
                                isMe ? "text-blue-100" : "text-slate-400"
                            )}>
                                {message.createdAt ? format(new Date(message.createdAt), 'HH:mm') : '-'}
                                {isMe && message.isTemporary && !message.failed && (
                                    <span
                                        className="w-2 h-2 rounded-full border border-blue-200 border-t-transparent animate-spin ml-1"/>
                                )}
                                {isMe && message.failed && (
                                    <span
                                        className="text-[10px] text-red-200 font-semibold ml-1 cursor-default"
                                        title="Failed to send">
                                        Failed
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    const isEmpty = !chat || Object.keys(chat).length == 0;

    return (
        <div
            className="h-full flex bg-slate-50 overflow-hidden">
            <div className="flex-1 flex flex-col min-w-0">
                {!isEmpty ? (
                    <>
                        <div
                            className="flex flex-wrap items-center justify-between gap-2 px-4 md:px-6 py-3.5 bg-white border-b border-slate-100 z-10">
                            <div className="flex items-center gap-2 md:gap-4 min-w-0 flex-1">
                                {isMobileView && (
                                    <Link to="/chats"
                                          className="md:hidden p-1 mr-1 text-slate-500 hover:text-blue-600 transition-colors">
                                        <ChevronLeft className="h-6 w-6"/>
                                    </Link>
                                )}
                                <div className="relative shrink-0">
                                    <Avatar className="h-10 w-10 border-2 border-slate-50 shadow-sm">
                                        <AvatarImage src={chat?.image} alt={chat?.name}/>
                                        <AvatarFallback
                                            className={cn(
                                                "font-semibold",
                                                isSupportChat
                                                    ? "bg-amber-100 text-amber-700"
                                                    : isDeliveryChat
                                                        ? "bg-emerald-100 text-emerald-700"
                                                        : "bg-blue-100 text-blue-600"
                                            )}>
                                            {isSupportChat
                                                ? <Headset className="w-4 h-4"/>
                                                : isDeliveryChat
                                                    ? <Truck className="w-4 h-4"/>
                                                    : chat?.name?.slice(0, 1)}
                                        </AvatarFallback>
                                    </Avatar>
                                    {canShowHeaderPresence && isOnline?.(otherUserId) && (
                                        <div
                                            className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-white rounded-full"/>
                                    )}
                                </div>
                                <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h2 className="text-sm font-bold text-slate-900 truncate">{chat?.name}</h2>
                                        {isSupportChat && userIsAdmin && (
                                            <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-5 border-amber-200 bg-amber-50 text-amber-800">
                                                Support
                                            </Badge>
                                        )}
                                        {isDeliveryChat && (
                                            <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-5 border-emerald-200 bg-emerald-50 text-emerald-800">
                                                Delivery
                                            </Badge>
                                        )}
                                        {isClosed && (
                                            <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-5 border-slate-200 bg-slate-100 text-slate-600">
                                                Closed
                                            </Badge>
                                        )}
                                        {chat?.orderId && (
                                            <Link
                                                to={`/orders/${chat.orderId}`}
                                                className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 transition-colors"
                                            >
                                                <Package className="w-3 h-3"/>
                                                Order #{String(chat.orderId).slice(0, 8)}
                                            </Link>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-1.5 mt-0.5">
                                        {isSupportChat ? (
                                            <>
                                                {canShowHeaderPresence && isOnline?.(otherUserId) && (
                                                    <span
                                                        title="Online"
                                                        aria-label="Online"
                                                        className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse shrink-0"
                                                    />
                                                )}
                                                <p className="text-[11px] text-slate-400 font-medium truncate">
                                                    {userIsAdmin
                                                        ? (chat?.assignedToUser
                                                            ? `Assigned to ${chat.assignedToUser.name}`
                                                            : 'Unassigned · Support Queue')
                                                        : isClosed
                                                            ? 'Conversation closed'
                                                            : chat?.assignedToUser
                                                                ? `With ${chat.assignedToUser.name}`
                                                                : 'A specialist will reply shortly'}
                                                </p>
                                            </>
                                        ) : canShowHeaderPresence ? (
                                            isOnline?.(otherUserId) ? (
                                                <>
                                                    <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse"/>
                                                    <p className="text-[11px] text-slate-500 font-medium">Online</p>
                                                </>
                                            ) : lastSeenAt?.(otherUserId) ? (
                                                <p className="text-[11px] text-slate-400 font-medium">
                                                    Last seen {formatLastSeen(lastSeenAt(otherUserId))}
                                                </p>
                                            ) : null
                                        ) : chat?.type === CHAT_TYPE.GROUP ? (
                                            (() => {
                                                const onlineCount = chat?.participants?.filter(p => presenceMap?.[p.id]?.online).length || 0;
                                                return onlineCount > 0 ? (
                                                    <>
                                                        <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse"/>
                                                        <p className="text-[11px] text-slate-500 font-medium">{onlineCount} online</p>
                                                    </>
                                                ) : null;
                                            })()
                                        ) : null}
                                    </div>
                                </div>
                            </div>

                            {isSupportChat && !userIsAdmin && !isClosed && (
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={supportActions?.closeMutation?.isPending}
                                    onClick={() => supportActions?.closeMutation?.mutate(chat.id)}
                                    className="h-8 text-xs border-slate-200 text-slate-700 hover:bg-slate-50"
                                >
                                    <XCircle className="w-3.5 h-3.5 mr-1.5"/>
                                    Close Request
                                </Button>
                            )}
                        </div>

                        {isSupportChat && userIsAdmin && (
                            <div className="flex flex-wrap items-center justify-between gap-2 px-4 md:px-6 py-2.5 bg-slate-50 border-b border-slate-200 text-xs">
                                <div className="flex items-center gap-2 text-slate-600">
                                    <UserCheck className="w-3.5 h-3.5 text-slate-500"/>
                                    {isClosed ? (
                                        <span>This support ticket is closed.</span>
                                    ) : chat?.assignedToUser ? (
                                        <span>
                                            Assigned to <strong className="text-slate-900">{chat.assignedToUser.name}</strong>
                                        </span>
                                    ) : (
                                        <span className="text-amber-700 font-medium">
                                            Unassigned ticket — claim to reply to this customer
                                        </span>
                                    )}
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                    {!isClosed && !chat?.assignedTo && (
                                        <Button
                                            type="button"
                                            size="sm"
                                            disabled={supportActions?.claimMutation?.isPending}
                                            onClick={() => supportActions?.claimMutation?.mutate(chat.id)}
                                            className="h-7 px-3 text-xs bg-blue-600 hover:bg-blue-700 text-white"
                                        >
                                            {supportActions?.claimMutation?.isPending ? 'Claiming...' : 'Claim Ticket'}
                                        </Button>
                                    )}

                                    {!isClosed && chat?.assignedTo && adminStaff.length > 0 && (
                                        <Select
                                            value={String(chat.assignedTo)}
                                            disabled={supportActions?.reassignMutation?.isPending}
                                            onValueChange={(assigneeId) => {
                                                if (assigneeId && String(assigneeId) !== String(chat.assignedTo)) {
                                                    supportActions?.reassignMutation?.mutate({
                                                        targetChatId: chat.id,
                                                        assigneeId,
                                                    });
                                                }
                                            }}
                                        >
                                            <SelectTrigger className="h-7 w-[170px] bg-white text-xs border-slate-200">
                                                <SelectValue placeholder="Reassign agent"/>
                                            </SelectTrigger>
                                            <SelectContent>
                                                {adminStaff.map((staff) => (
                                                    <SelectItem key={staff.id} value={String(staff.id)}>
                                                        {staff.name}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    )}

                                    {!isClosed ? (
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            disabled={supportActions?.closeMutation?.isPending}
                                            onClick={() => supportActions?.closeMutation?.mutate(chat.id)}
                                            className="h-7 px-2.5 text-xs border-slate-200 text-slate-700 bg-white hover:bg-slate-100"
                                        >
                                            Close
                                        </Button>
                                    ) : (
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            disabled={supportActions?.reopenMutation?.isPending}
                                            onClick={() => supportActions?.reopenMutation?.mutate(chat.id)}
                                            className="h-7 px-2.5 text-xs border-blue-200 text-blue-700 bg-white hover:bg-blue-50"
                                        >
                                            <RotateCcw className="w-3 h-3 mr-1"/>
                                            Reopen
                                        </Button>
                                    )}
                                </div>
                            </div>
                        )}

                        <ScrollArea className="flex-1 min-h-0" ref={scrollAreaRef}>
                            <div className="flex flex-col p-6">
                                {/* Top Sentinel for Infinite Scroll */}
                                <div ref={topSentinelRef} className="h-1"/>

                                {isFetchingNextPage && (
                                    <div className="flex justify-center py-4">
                                        <Loader2 className="h-6 w-6 text-blue-600 animate-spin"/>
                                    </div>
                                )}

                                {chat?.messages?.length > 0 ? (
                                    chat.messages.map((message, index) => renderMessage(message, index, chat.messages))
                                ) : (
                                    <div className="flex flex-col items-center justify-center py-20 opacity-40">
                                        <div
                                            className="w-16 h-16 bg-white rounded-full flex items-center justify-center mb-4 shadow-sm">
                                            <Send className="h-8 w-8 text-blue-600 transform rotate-45"/>
                                        </div>
                                        <p className="text-sm font-medium">No messages yet</p>
                                        <p className="text-xs mt-1">Send a greeting to start the conversation!</p>
                                    </div>
                                )}
                                <div ref={messagesEndRef}/>
                            </div>
                        </ScrollArea>

                        {/* Typing indicator */}
                        {(() => {
                            const typing = getTypingUsers?.(chat?.id) || [];
                            if (typing.length === 0) return null;
                            const names = typing.map(t => t.userName?.split(' ')[0]).join(', ');
                            return (
                                <div className="px-6 py-1.5 text-xs text-slate-500 animate-pulse">
                                    <span className="font-medium text-slate-600">{names}</span>
                                    {typing.length === 1 ? ' is typing...' : ' are typing...'}
                                </div>
                            );
                        })()}

                        <div className="p-4 bg-white border-t border-slate-100">
                            {isClosed ? (
                                <div className="flex flex-wrap items-center justify-between gap-2 py-3 px-4 bg-slate-50 rounded-2xl border border-slate-200">
                                    <div className="flex items-center gap-2 text-sm text-slate-600">
                                        <Lock className="w-4 h-4 text-slate-400"/>
                                        <span>
                                            {isDeliveryChat
                                                ? 'This delivery conversation is closed because the order is complete.'
                                                : 'This support conversation is closed.'}
                                        </span>
                                    </div>
                                    {isSupportChat && !userIsAdmin && onOpenSupport && (
                                        <Button
                                            type="button"
                                            size="sm"
                                            disabled={isOpeningSupport}
                                            onClick={onOpenSupport}
                                            className="h-8 text-xs bg-blue-600 hover:bg-blue-700 text-white"
                                        >
                                            {isOpeningSupport ? 'Opening...' : 'Message Aspire Care'}
                                        </Button>
                                    )}
                                </div>
                            ) : isSupportAdminReadOnlyLock ? (
                                <div className="flex flex-wrap items-center justify-between gap-2 py-3 px-4 bg-amber-50 rounded-2xl border border-amber-200">
                                    <span className="text-sm text-amber-800">
                                        {!chat?.assignedTo
                                            ? 'Claim this support ticket to reply to the customer.'
                                            : `Assigned to ${chat?.assignedToUser?.name || 'another agent'} — reassign to yourself to reply.`}
                                    </span>
                                    {!chat?.assignedTo && (
                                        <Button
                                            type="button"
                                            size="sm"
                                            disabled={supportActions?.claimMutation?.isPending}
                                            onClick={() => supportActions?.claimMutation?.mutate(chat.id)}
                                            className="h-8 text-xs bg-blue-600 hover:bg-blue-700 text-white"
                                        >
                                            Claim Now
                                        </Button>
                                    )}
                                </div>
                            ) : blockStatus?.blocked ? (
                                <div className="flex items-center justify-center gap-2 py-3 px-4 bg-slate-50 rounded-2xl border border-slate-100">
                                    <span className="text-sm text-slate-500">
                                        {blockStatus.blockedByMe
                                            ? 'You blocked this user.'
                                            : 'You have been blocked.'}
                                    </span>
                                    {blockStatus.blockedByMe && (
                                        <button
                                            type="button"
                                            onClick={toggleBlock}
                                            disabled={isBlockLoading}
                                            className="text-sm font-medium text-blue-600 hover:text-blue-700 disabled:opacity-50"
                                        >
                                            Unblock
                                        </button>
                                    )}
                                </div>
                            ) : (
                            <form onSubmit={handleSendMessage}
                                  className="flex items-end gap-2.5 bg-slate-50 p-2 rounded-xl border border-slate-200 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/15 transition-colors">
                                <div className="flex-shrink-0 mb-1 ml-1">
                                    <ImageInputInplace image={newImage} setImage={setNewImage}/>
                                </div>
                                <textarea
                                    placeholder="Type your message..."
                                    value={newMessage}
                                    onChange={(e) => {
                                        setNewMessage(e.target.value);
                                        if (e.target.value && chat?.id) emitTyping?.(chat.id);
                                    }}
                                    onKeyDown={(e) => {
                                        if (e.key == 'Enter' && !e.shiftKey) {
                                            e.preventDefault();
                                            handleSendMessage(e);
                                        }
                                    }}
                                    className="flex-1 max-h-32 min-h-[40px] bg-transparent border-none focus:ring-0 focus:outline-none text-sm resize-none px-1 text-slate-700"
                                />
                                <Button
                                    type="submit"
                                    size="icon"
                                    disabled={(!newMessage.trim() && !newImage) || isSending}
                                    className={cn(
                                        "h-10 w-10 rounded-xl transition-all duration-200 flex-shrink-0 mb-1 mr-1",
                                        (newMessage.trim() || newImage) && !isSending ? "bg-blue-600 hover:bg-blue-700 shadow-md translate-y-0" : "bg-slate-200 text-slate-400 translate-y-1"
                                    )}
                                >
                                    {isSending ? (
                                        <span className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin"/>
                                    ) : (
                                        <Send className="h-4 w-4"/>
                                    )}
                                </Button>
                            </form>
                            )}
                        </div>
                    </>
                ) : (
                    <div className="flex-1 flex flex-col items-center justify-center p-10 text-center bg-white">
                        <div className="w-16 h-16 bg-slate-100 border border-slate-200 rounded-xl flex items-center justify-center mb-5 text-blue-600">
                            {userIsAdmin ? <Send className="h-7 w-7"/> : userIsDelivery ? <Truck className="h-7 w-7"/> : <Headset className="h-7 w-7"/>}
                        </div>
                        <h3 className="text-lg font-semibold text-slate-900 mb-1.5">
                            {userIsAdmin
                                ? 'Your Messages'
                                : userIsDelivery
                                    ? 'Delivery Messaging'
                                    : 'Aspire Care & Order Messaging'}
                        </h3>
                        <p className="text-slate-500 max-w-[340px] text-sm leading-relaxed mb-6">
                            {userIsAdmin
                                ? 'Select a conversation, check the Support Inbox to claim customer inquiries, or start a staff group chat.'
                                : userIsDelivery
                                    ? 'Message admins or team members from the sidebar, or open a delivery chat directly from an assigned order.'
                                    : 'Need help with a product or order? Message Aspire Care below or select an existing conversation.'}
                        </p>
                        {userIsAdmin ? (
                            <div className="flex flex-wrap items-center justify-center gap-3">
                                {onSwitchToSupportInbox && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        className="rounded-lg h-10 px-4 font-medium"
                                        onClick={onSwitchToSupportInbox}
                                    >
                                        <Headset className="w-4 h-4 mr-2"/>
                                        Open Support Inbox
                                    </Button>
                                )}
                                <Button
                                    type="button"
                                    className="bg-blue-600 hover:bg-blue-700 rounded-lg h-10 px-5 font-medium transition-colors"
                                    onClick={() => handleUserSelectorDialogOpen([], null)}
                                >
                                    New Staff Group
                                </Button>
                            </div>
                        ) : !userIsDelivery ? (
                            <Button
                                type="button"
                                disabled={isOpeningSupport}
                                className="bg-blue-600 hover:bg-blue-700 rounded-lg h-10 px-5 font-medium transition-colors"
                                onClick={onOpenSupport}
                            >
                                <Headset className="w-4 h-4 mr-2"/>
                                {isOpeningSupport ? 'Opening...' : 'Message Aspire Care'}
                            </Button>
                        ) : null}
                    </div>
                )}
            </div>

            {/* Side Chat Info - Shown on desktop screens */}
            <div className='hidden xl:block xl:w-[350px] 2xl:w-[400px] flex-shrink-0 h-full overflow-hidden border-l border-slate-100 bg-white'>
                {!isEmpty && chat?.name && (
                    <ChatInfo
                        chatId={chat?.id}
                        name={chat?.name}
                        image={chat?.image}
                        type={chat.type}
                        status={chat.status}
                        orderId={chat.orderId}
                        assignedToUser={chat.assignedToUser}
                        events={chat.events}
                        participants={chat.participants}
                        handleUserSelectorDialogOpen={handleUserSelectorDialogOpen}
                        userIsAdmin={userIsAdmin}
                        isOnline={canShowHeaderPresence ? isOnline?.(otherUserId) : false}
                        presenceMap={presenceMap}
                        blockStatus={blockStatus}
                        toggleBlock={toggleBlock}
                        isBlockLoading={isBlockLoading}
                    />
                )}
            </div>
        </div>
    )
}

export default React.memo(ChatMessages)