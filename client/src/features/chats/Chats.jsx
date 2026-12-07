import {useState, useEffect, useCallback, useMemo, useRef} from 'react';
import {useLocation, useNavigate, useParams, useSearchParams} from "react-router-dom";
import {useQueryClient} from '@tanstack/react-query';

import {Button} from "@/components/ui/button";
import ChatList from './ChatList';
import ChatMessages from './ChatMessages';
import ChatSearch from './ChatSearch';
import SupportInboxList from './SupportInboxList';
import {TOAST_TYPE} from "@/constants/app.constants";
import UserSelectorDialog from './UserSelectorDialog';

import {Skeleton} from "@/components/ui/skeleton";
import {useUserStore} from "@/store/useUserStore.js";
import {PERMISSION} from "@/constants/auth.constants";
import {CHAT_TYPE} from "@/constants/chat.constants";
import {hasPermission, isAdmin} from "@/utils/AuthUtils";

import {useChatData} from './hooks/useChatData';
import {useChatSync} from './hooks/useChatSync';
import {useChatActions} from './hooks/useChatActions';
import {
    useSupportInbox,
    useAdminStaff,
    useOpenSupportChat,
    useResolveTargetConversation,
    useSupportWorkflowActions,
} from './hooks/useSupportQueue';
import {useDeliveryMen} from '@/features/order/hooks/useOrders';
import {usePresence} from './hooks/usePresence';
import {useTypingIndicator} from './hooks/useTypingIndicator';
import {useBlockUser} from './hooks/useBlockUser';
import {toastify} from '@/common/toastify.js';
import {cn} from '@/lib/utils';
import {queryKeys} from "@/services/reactQuery/queryKeys";

const Chat = () => {
    const {id} = useParams();
    const location = useLocation();
    const [searchParams, setSearchParams] = useSearchParams();
    const navigate = useNavigate();
    const skipNextLocationResetRef = useRef(false);
    const prevIdRef = useRef(id);
    const {user} = useUserStore();
    const socket = useUserStore(state => state.socket);
    const queryClient = useQueryClient();

    const userIsAdmin = isAdmin(user);
    const userIsDelivery = hasPermission(user, PERMISSION.DELIVERY_MAN_ACCESS) && !userIsAdmin;

    const [sidebarTab, setSidebarTab] = useState('chats');
    const [inboxFilter, setInboxFilter] = useState('unassigned');
    const [searchedUser, setSearchedUser] = useState(null);
    const [newChat, setNewChat] = useState(null);
    const [isUserSelectionDrawerOpen, setIsUserSelectionDrawerOpen] = useState(false);
    const [preSelectedUserIds, setPreSelectedUserIds] = useState([]);
    const [avoidUserIds, setAvoidUserIds] = useState([]);

    const {
        chats,
        selectedChat,
        chatMapByParticipants,
        isChatsLoading,
        isSelectedChatLoading,
        isSelectedChatError,
        fetchNextPage,
        hasNextPage,
        isFetchingNextPage
    } = useChatData(id);

    const {data: supportInboxData, isLoading: isSupportInboxLoading} = useSupportInbox(inboxFilter, {
        enabled: Boolean(user?.id && userIsAdmin),
    });

    const {data: adminStaff = []} = useAdminStaff({
        enabled: Boolean(user?.id && (userIsAdmin || userIsDelivery)),
    });

    const {data: deliveryStaff = []} = useDeliveryMen({
        enabled: Boolean(user?.id && userIsDelivery),
    });

    const {mutate: openSupport, isPending: isOpeningSupport} = useOpenSupportChat();
    const {mutateAsync: resolveTargetConversation} = useResolveTargetConversation();
    const supportActions = useSupportWorkflowActions(id);

    const teamDirectory = useMemo(() => {
        if (!userIsDelivery) return [];
        const byId = new Map();
        adminStaff.forEach((staff) => {
            if (staff?.id && String(staff.id) !== String(user?.id)) {
                byId.set(String(staff.id), {...staff, roleLabel: 'Admin'});
            }
        });
        deliveryStaff.forEach((courier) => {
            if (courier?.id && String(courier.id) !== String(user?.id) && !byId.has(String(courier.id))) {
                byId.set(String(courier.id), {...courier, roleLabel: 'Courier'});
            }
        });
        return Array.from(byId.values());
    }, [userIsDelivery, adminStaff, deliveryStaff, user?.id]);

    const {presenceMap, isOnline, lastSeenAt, mergePresence} = usePresence(socket, chats);
    const {emitTyping, getTypingUsers} = useTypingIndicator(socket);

    const handleAccessRevoked = useCallback(() => {
        setNewChat(null);
        setSearchedUser(null);
        navigate('/chats', {replace: true});
    }, [navigate]);

    const activeChatId = newChat ? undefined : id;

    const canMarkSeen = useMemo(() => {
        if (!activeChatId || !user?.id) return false;
        if (!selectedChat?.id || String(selectedChat.id) !== String(activeChatId)) return false;
        if (Array.isArray(selectedChat.participants)) {
            return selectedChat.participants.some(
                (p) => String(p?.id ?? p?.userId) === String(user.id)
            );
        }
        return !userIsAdmin && selectedChat.type !== CHAT_TYPE.SUPPORT;
    }, [activeChatId, user?.id, selectedChat?.id, selectedChat?.participants, selectedChat?.type, userIsAdmin]);

    const {updateChatOnMessage} = useChatSync(
        activeChatId,
        user?.id,
        mergePresence,
        handleAccessRevoked,
        canMarkSeen
    );

    const {blockStatus, toggleBlock, isLoading: isBlockLoading} = useBlockUser(
        newChat || selectedChat, user?.id
    );

    const handleNewChat = useCallback((chatId) => {
        setSearchedUser(null);
        setNewChat(null);
        navigate(`/chats/${chatId}`, {replace: true});
        queryClient.invalidateQueries({queryKey: queryKeys.chats.selected(chatId)});
    }, [navigate, queryClient]);

    const {handleSendMessage, handleGroupManagementRequest, isSending} = useChatActions(
        activeChatId,
        user?.id,
        updateChatOnMessage,
        handleNewChat,
    );

    useEffect(() => {
        const idChanged = prevIdRef.current !== id;
        prevIdRef.current = id;
        if (!idChanged && skipNextLocationResetRef.current) {
            skipNextLocationResetRef.current = false;
            return;
        }
        skipNextLocationResetRef.current = false;
        setNewChat(null);
        setSearchedUser(null);
    }, [id, location.key]);

    const handleSelectTargetUser = useCallback(async (person) => {
        if (!person?.id || !user?.id || String(person.id) === String(user.id)) return;
        if (!userIsAdmin && !userIsDelivery) return;

        try {
            const resolved = await resolveTargetConversation(person.id);
            if ((resolved?.mode === 'support' || resolved?.mode === 'existing') && resolved.chatId) {
                setSearchedUser(null);
                setNewChat(null);
                navigate(`/chats/${resolved.chatId}`, {replace: true});
                return;
            }
            if (resolved?.mode === 'direct_draft' && resolved.receiver) {
                setSearchedUser(resolved.receiver);
            }
        } catch {
            // Error toast handled by useResolveTargetConversation
        }
    }, [user?.id, userIsAdmin, userIsDelivery, resolveTargetConversation, navigate]);

    useEffect(() => {
        const receiverId = searchParams.get('receiverId');
        if (!receiverId || !user?.id || isChatsLoading) return;

        const clearReceiverParam = () => {
            setSearchParams((prev) => {
                const next = new URLSearchParams(prev);
                next.delete('receiverId');
                return next;
            }, {replace: true});
        };

        if (!(userIsAdmin || userIsDelivery) || String(receiverId) === String(user.id)) {
            clearReceiverParam();
            return;
        }

        const ids = [user.id, receiverId].sort((a, b) => String(a).localeCompare(String(b)));
        const existingChat = chatMapByParticipants.get(`${ids[0]}_${ids[1]}`);
        if (existingChat?.id) {
            setNewChat(null);
            setSearchedUser(null);
            navigate(`/chats/${existingChat.id}`, {replace: true});
            return;
        }

        skipNextLocationResetRef.current = true;
        clearReceiverParam();
        handleSelectTargetUser({id: receiverId});
    }, [searchParams, setSearchParams, user?.id, userIsAdmin, userIsDelivery, isChatsLoading, chatMapByParticipants, navigate, handleSelectTargetUser]);

    useEffect(() => {
        if (isSelectedChatError) {
            navigate('/chats');
        }
    }, [isSelectedChatError, navigate]);

    useEffect(() => {
        if (!searchedUser || !user?.id || !(userIsAdmin || userIsDelivery)) return;

        const ids = [user?.id, searchedUser?.id].sort((a, b) => String(a).localeCompare(String(b)));
        const key = `${ids[0]}_${ids[1]}`;
        const existingChat = chatMapByParticipants.get(key);

        if (!existingChat?.id) {
            setNewChat({
                id: Date.now().toString() + Math.random().toString(36).slice(2),
                name: searchedUser.name,
                type: 'direct',
                participants: [
                    {id: user.id, name: user.name},
                    {id: searchedUser.id, name: searchedUser.name, image: searchedUser.image},
                ],
            });
            return;
        }

        handleNewChat(existingChat.id);
    }, [searchedUser, user, userIsAdmin, userIsDelivery, chatMapByParticipants, handleNewChat]);

    const handleUserSelectorDialogOpen = (alreadyParticipants, preSelectedUserId) => {
        if (!userIsAdmin) return;
        if (preSelectedUserId) {
            setPreSelectedUserIds([preSelectedUserId]);
        }
        if (alreadyParticipants?.length) {
            const ids = alreadyParticipants.map((participant) => participant.userId);
            setAvoidUserIds(ids);
        }
        setIsUserSelectionDrawerOpen(true);
    };

    const handleOpenSupport = useCallback((orderId = null) => {
        if (isOpeningSupport) return;
        openSupport({orderId});
    }, [isOpeningSupport, openSupport]);

    const onGroupManagementSuccess = (data) => {
        setIsUserSelectionDrawerOpen(false);
        toastify(TOAST_TYPE.SUCCESS, data.message)
        if (!id) navigate(`/chats/${data.data}`);
    };

    const handleGroupAction = (users, action) => {
        handleGroupManagementRequest(users, action, onGroupManagementSuccess);
    };

    const onSendMessage = (content, image) => {
        handleSendMessage(content, image, searchedUser);
    };

    const unassignedCount = supportInboxData?.counts?.unassigned || 0;

    return (
        <div className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 py-3">
            <div
                className="h-[calc(100vh-5.5rem)] min-h-[480px] flex bg-white rounded-xl overflow-hidden border border-slate-200 shadow-sm relative">
                {/* Sidebar - Hidden on mobile when a chat is selected */}
                <div className={cn(
                    "w-full md:w-[300px] xl:w-[340px] 2xl:w-[380px] flex-shrink-0 flex flex-col border-r border-slate-200 bg-slate-50/50 transition-all duration-300",
                    (id || newChat) ? "hidden md:flex" : "flex"
                )}>
                    <div className="p-5 pb-3">
                        <div className="flex items-center justify-between mb-4 gap-2">
                            <h1 className="text-xl font-semibold text-slate-900 tracking-tight">Messages</h1>
                            {userIsAdmin && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    aria-label="Start new conversation"
                                    className="h-9 w-9 rounded-lg bg-white border-slate-200 text-slate-700 hover:text-blue-600 hover:bg-blue-50"
                                    onClick={() => handleUserSelectorDialogOpen([], null)}
                                >
                                    <span className="text-lg leading-none">+</span>
                                </Button>
                            )}
                        </div>

                        {userIsAdmin && (
                            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg mb-3">
                                <button
                                    type="button"
                                    onClick={() => setSidebarTab('chats')}
                                    className={cn(
                                        'text-xs font-medium py-1.5 rounded-md transition-colors',
                                        sidebarTab === 'chats'
                                            ? 'bg-white text-slate-900 shadow-sm'
                                            : 'text-slate-600 hover:text-slate-900'
                                    )}
                                >
                                    My Chats
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setSidebarTab('support-inbox')}
                                    className={cn(
                                        'text-xs font-medium py-1.5 rounded-md transition-colors flex items-center justify-center gap-1.5',
                                        sidebarTab === 'support-inbox'
                                            ? 'bg-white text-slate-900 shadow-sm'
                                            : 'text-slate-600 hover:text-slate-900'
                                    )}
                                >
                                    <span>Support Inbox</span>
                                    {unassignedCount > 0 && (
                                        <span className="px-1.5 py-0.2 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800">
                                            {unassignedCount}
                                        </span>
                                    )}
                                </button>
                            </div>
                        )}

                        {((userIsAdmin && sidebarTab === 'chats') || userIsDelivery) && (
                            <ChatSearch
                                setSearchedUser={handleSelectTargetUser}
                                localDirectory={userIsDelivery ? teamDirectory : null}
                                placeholder={userIsDelivery ? "Message admin or courier..." : "Search for people..."}
                                groupHeading={userIsDelivery ? "Store Team" : "People"}
                            />
                        )}
                    </div>

                    <div className="flex-1 overflow-hidden">
                        {(isChatsLoading || !user?.id) ? (
                            <div className="px-4 py-2 space-y-3">
                                {Array.from({length: 6}).map((_, idx) => (
                                    <div key={idx} className="flex items-center gap-3 p-2">
                                        <Skeleton className="h-10 w-10 rounded-full shrink-0"/>
                                        <div className="flex-1 space-y-2">
                                            <Skeleton className="h-3.5 w-32"/>
                                            <Skeleton className="h-3 w-44"/>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : userIsAdmin && sidebarTab === 'support-inbox' ? (
                            <SupportInboxList
                                filter={inboxFilter}
                                onFilterChange={setInboxFilter}
                                chats={supportInboxData?.chats || []}
                                counts={supportInboxData?.counts || {}}
                                isLoading={isSupportInboxLoading}
                                onClaim={(ticketId) => supportActions.claimMutation.mutate(ticketId)}
                                claimingChatId={supportActions.claimMutation.isPending ? supportActions.claimMutation.variables : null}
                            />
                        ) : (
                            <ChatList
                                chats={chats || []}
                                handleUserSelectorDialogOpen={handleUserSelectorDialogOpen}
                                isOnline={isOnline}
                                userIsAdmin={userIsAdmin}
                                userIsDelivery={userIsDelivery}
                            />
                        )}
                    </div>
                </div>

                {/* Main Chat Area - Hidden on mobile when no chat is selected */}
                <div className={cn(
                    "flex-1 flex flex-col min-w-0 bg-white transition-all duration-300",
                    !id && !newChat ? "hidden md:flex" : "flex"
                )}>
                    {isSelectedChatLoading || !user?.id ? (
                        <div className="flex-1 flex flex-col">
                            <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-3">
                                <Skeleton className="h-10 w-10 rounded-full"/>
                                <div className="space-y-1.5">
                                    <Skeleton className="h-4 w-36"/>
                                    <Skeleton className="h-3 w-20"/>
                                </div>
                            </div>
                            <div className="flex-1 p-5 space-y-4">
                                <Skeleton className="h-12 w-60 rounded-xl"/>
                                <Skeleton className="h-12 w-72 rounded-xl ml-auto"/>
                                <Skeleton className="h-12 w-52 rounded-xl"/>
                            </div>
                        </div>
                    ) : (
                        <ChatMessages
                            onSendMessage={onSendMessage}
                            chat={newChat || selectedChat || {}}
                            handleUserSelectorDialogOpen={handleUserSelectorDialogOpen}
                            isMobileView={!!(id || newChat)}
                            fetchNextPage={fetchNextPage}
                            hasNextPage={hasNextPage}
                            isFetchingNextPage={isFetchingNextPage}
                            isOnline={isOnline}
                            lastSeenAt={lastSeenAt}
                            presenceMap={presenceMap}
                            getTypingUsers={getTypingUsers}
                            emitTyping={emitTyping}
                            blockStatus={blockStatus}
                            toggleBlock={toggleBlock}
                            isBlockLoading={isBlockLoading}
                            isSending={isSending}
                            userIsAdmin={userIsAdmin}
                            adminStaff={adminStaff}
                            supportActions={supportActions}
                            onOpenSupport={() => handleOpenSupport(selectedChat?.orderId || null)}
                            isOpeningSupport={isOpeningSupport}
                            onSwitchToSupportInbox={() => setSidebarTab('support-inbox')}
                        />
                    )}
                </div>

                {userIsAdmin && (
                    <UserSelectorDialog
                        isOpen={isUserSelectionDrawerOpen}
                        onClose={() => setIsUserSelectionDrawerOpen(false)}
                        preSelecteedUserIds={preSelectedUserIds}
                        avoidUserIds={avoidUserIds}
                        confirmUsersSelection={handleGroupAction}
                    />
                )}
            </div>
        </div>
    );
};

export default Chat;
