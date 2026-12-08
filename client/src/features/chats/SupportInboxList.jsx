import React from 'react';
import {Link, useParams} from 'react-router-dom';
import {Headset, Package, UserCheck} from 'lucide-react';
import {cn} from '@/lib/utils';
import {Button} from '@/components/ui/button';
import {Badge} from '@/components/ui/badge';
import {ScrollArea} from '@/components/ui/scroll-area';
import {Avatar, AvatarFallback, AvatarImage} from '@/components/ui/avatar';
import {Skeleton} from '@/components/ui/skeleton';
import {getLastMessageTime} from '@/utils/DateUtils';

const INBOX_FILTERS = [
    {key: 'unassigned', label: 'Unassigned'},
    {key: 'mine', label: 'Mine'},
    {key: 'open', label: 'Open'},
    {key: 'closed', label: 'Closed'},
];

const SupportInboxList = ({
    filter,
    onFilterChange,
    chats = [],
    counts = {},
    isLoading,
    onClaim,
    claimingChatId,
}) => {
    const {id} = useParams();

    return (
        <div className="flex flex-col h-full">
            <div className="grid grid-cols-4 gap-1.5 mb-3 px-2">
                {INBOX_FILTERS.map((tab) => {
                    const count = counts?.[tab.key] ?? 0;
                    const active = filter === tab.key;
                    return (
                        <Button
                            key={tab.key}
                            type="button"
                            variant={active ? 'default' : 'ghost'}
                            size="sm"
                            onClick={() => onFilterChange(tab.key)}
                            className={cn(
                                'h-8 px-1.5 text-[11px] font-medium transition-colors',
                                active
                                    ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm'
                                    : 'text-slate-600 hover:bg-slate-100'
                            )}
                        >
                            <span>{tab.label}</span>
                            {count > 0 && (
                                <span className={cn(
                                    'ml-1 px-1 rounded-full text-[10px]',
                                    active ? 'bg-blue-500 text-white' : 'bg-slate-200 text-slate-700'
                                )}>
                                    {count}
                                </span>
                            )}
                        </Button>
                    );
                })}
            </div>

            <ScrollArea className="flex-1">
                <div className="flex flex-col gap-1.5 px-2 pb-4">
                    {isLoading ? (
                        Array.from({length: 5}).map((_, idx) => (
                            <div key={idx} className="p-3 rounded-xl border border-slate-200 bg-white space-y-2">
                                <div className="flex items-center gap-3">
                                    <Skeleton className="h-9 w-9 rounded-full shrink-0"/>
                                    <div className="flex-1 space-y-1.5">
                                        <Skeleton className="h-3.5 w-32"/>
                                        <Skeleton className="h-3 w-44"/>
                                    </div>
                                </div>
                            </div>
                        ))
                    ) : chats.length > 0 ? (
                        chats.map((chat) => {
                            const isSelected = String(chat.id) === String(id);
                            const isUnclaimedOpen = chat.status === 'open' && !chat.assignedTo;
                            const isClaimingThis = String(claimingChatId || '') === String(chat.id);
                            return (
                                <div
                                    key={chat.id}
                                    className={cn(
                                        'p-3 rounded-xl border transition-all duration-150 bg-white',
                                        isSelected
                                            ? 'border-blue-300 bg-blue-50/70 shadow-sm'
                                            : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/70'
                                    )}
                                >
                                    <Link to={`/chats/${chat.id}`} className="flex items-start gap-3 min-w-0">
                                        <Avatar className="h-10 w-10 border border-slate-200 shrink-0">
                                            <AvatarImage src={chat.image} alt={chat.name}/>
                                            <AvatarFallback className="bg-amber-100 text-amber-700 font-semibold">
                                                {chat.name?.slice(0, 1) || 'C'}
                                            </AvatarFallback>
                                        </Avatar>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center justify-between gap-2">
                                                <h3 className="text-sm font-semibold text-slate-900 truncate">
                                                    {chat.name || 'Customer'}
                                                </h3>
                                                <span className="text-[10px] text-slate-400 whitespace-nowrap">
                                                    {getLastMessageTime(chat.lastSent)}
                                                </span>
                                            </div>
                                            <p className="text-xs text-slate-500 truncate mt-0.5">
                                                {chat.lastMessage || 'No messages yet'}
                                            </p>
                                            <div className="flex flex-wrap items-center gap-1.5 mt-2">
                                                {chat.orderId && (
                                                    <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-5 border-slate-200 text-slate-600">
                                                        <Package className="w-2.5 h-2.5 mr-1"/>
                                                        #{String(chat.orderId).slice(0, 8)}
                                                    </Badge>
                                                )}
                                                {chat.status === 'closed' ? (
                                                    <Badge className="text-[10px] px-1.5 py-0 h-5 bg-slate-100 text-slate-600 border border-slate-200 hover:bg-slate-100">
                                                        Closed
                                                    </Badge>
                                                ) : chat.assignedToUser ? (
                                                    <Badge className="text-[10px] px-1.5 py-0 h-5 bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-50">
                                                        <UserCheck className="w-2.5 h-2.5 mr-1"/>
                                                        {chat.assignedToUser.name}
                                                    </Badge>
                                                ) : (
                                                    <Badge className="text-[10px] px-1.5 py-0 h-5 bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-50">
                                                        Unassigned
                                                    </Badge>
                                                )}
                                            </div>
                                        </div>
                                    </Link>

                                    {isUnclaimedOpen && (
                                        <div className="mt-2.5 pt-2 border-t border-slate-100 flex justify-end">
                                            <Button
                                                type="button"
                                                size="sm"
                                                disabled={isClaimingThis}
                                                onClick={() => onClaim?.(chat.id)}
                                                className="h-7 px-3 text-xs bg-blue-600 hover:bg-blue-700 text-white rounded-md"
                                            >
                                                {isClaimingThis ? 'Claiming...' : 'Claim'}
                                            </Button>
                                        </div>
                                    )}
                                </div>
                            );
                        })
                    ) : (
                        <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
                            <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mb-3">
                                <Headset className="h-6 w-6 text-slate-400"/>
                            </div>
                            <p className="text-sm text-slate-600 font-medium">No tickets in {filter}</p>
                            <p className="text-xs text-slate-400 mt-1">
                                New customer support requests appear here automatically.
                            </p>
                        </div>
                    )}
                </div>
            </ScrollArea>
        </div>
    );
};

export default React.memo(SupportInboxList);
