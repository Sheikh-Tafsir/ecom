import {useState, useEffect, useCallback} from 'react';
import {useLocation, useNavigate, useParams, useSearchParams} from "react-router-dom";
import {useQueryClient} from '@tanstack/react-query';

import {Button} from "@/components/ui/button";
import ChatList from './ChatList';
import ChatMessages from './ChatMessages';
import ChatSearch from './ChatSearch';
import {TOAST_TYPE} from "@/constants/app.constants";
import UserSelectorDialog from './UserSelectorDialog';

import {Skeleton} from "@/components/ui/skeleton";
import {useUserStore} from "@/store/useUserStore.js";
import {AuthenticatedAxios} from "@/services/http/Axios.js";

import {useChatData} from './hooks/useChatData';
import {useChatSync} from './hooks/useChatSync';
import {useChatActions} from './hooks/useChatActions';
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
    const {user} = useUserStore();
    const socket = useUserStore(state => state.socket);
    const queryClient = useQueryClient();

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

    const {presenceMap, isOnline, lastSeenAt, mergePresence} = usePresence(socket, chats);
    const {emitTyping, getTypingUsers} = useTypingIndicator(socket);

    const {updateChatOnMessage} = useChatSync(id, user?.id, mergePresence);

    const {blockStatus, toggleBlock, isLoading: isBlockLoading} = useBlockUser(
        newChat || selectedChat, user?.id
    );

    const handleNewChat = useCallback((chatId) => {
        setSearchedUser(null);
        setNewChat(null);
        navigate(`/chats/${chatId}`, {replace: true});
        queryClient.invalidateQueries(queryKeys.chats.selected(chatId));
    }, [navigate, queryClient]);

    const activeChatId = newChat ? undefined : id;

    const {handleSendMessage, handleGroupManagementRequest, isSending} = useChatActions(
        activeChatId,
        user?.id,
        updateChatOnMessage,
        handleNewChat,
    );

    useEffect(() => {
        if (id) {
            setNewChat(null);
            setSearchedUser(null);
        }
    }, [id]);

    useEffect(() => {
        const receiverId = searchParams.get('receiverId');
        if (!receiverId || !user?.id || isChatsLoading) return;

        let cancelled = false;

        const clearReceiverParam = () => {
            setSearchParams((prev) => {
                const next = new URLSearchParams(prev);
                next.delete('receiverId');
                return next;
            }, {replace: true});
        };

        if (String(receiverId) === String(user.id)) {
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

        const resolveReceiver = async () => {
            const stateReceiver = location.state?.receiver;
            if (stateReceiver && String(stateReceiver.id) === String(receiverId)) {
                setSearchedUser(stateReceiver);
                clearReceiverParam();
                return;
            }

            try {
                const res = await AuthenticatedAxios.get('/users/support');
                const support = res.data?.data;
                if (!cancelled && support && String(support.id) === String(receiverId)) {
                    setSearchedUser(support);
                    clearReceiverParam();
                    return;
                }
            } catch {
                // Fall through to generic lookup or minimal fallback
            }

            try {
                const res = await AuthenticatedAxios.get(`/users/${receiverId}`);
                if (!cancelled && res.data?.data?.id) {
                    setSearchedUser(res.data.data);
                    clearReceiverParam();
                    return;
                }
            } catch {
                // Non-admin accounts may not have permission for GET /users/:id
            }

            if (!cancelled) {
                setSearchedUser({id: receiverId, name: 'Support Agent', image: null});
                clearReceiverParam();
            }
        };

        resolveReceiver();
        return () => {
            cancelled = true;
        };
    }, [searchParams, setSearchParams, location.state, user?.id, isChatsLoading, chatMapByParticipants, navigate]);

    useEffect(() => {
        if (isSelectedChatError) {
            navigate('/chats');
        }
    }, [isSelectedChatError, navigate]);

    useEffect(() => {
        if (!searchedUser || !user?.id) return;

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
    }, [searchedUser, user, chatMapByParticipants, handleNewChat]);

    const handleUserSelectorDialogOpen = (alreadyParticipants, preSelectedUserId) => {
        if (preSelectedUserId) {
            setPreSelectedUserIds([preSelectedUserId]);
        }
        if (alreadyParticipants?.length) {
            const ids = alreadyParticipants.map((participant) => participant.userId);
            setAvoidUserIds(ids);
        }
        setIsUserSelectionDrawerOpen(true);
    }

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
                        <div className="flex items-center justify-between mb-4">
                            <h1 className="text-xl font-semibold text-slate-900 tracking-tight">Messages</h1>
                            <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                aria-label="Start new conversation"
                                className="h-9 w-9 rounded-lg bg-white border-slate-200 text-slate-700 hover:text-blue-600 hover:bg-blue-50"
                                onClick={() => setIsUserSelectionDrawerOpen(true)}
                            >
                                <span className="text-lg leading-none">+</span>
                            </Button>
                        </div>
                        <ChatSearch setSearchedUser={setSearchedUser}/>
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
                        ) : (
                            <ChatList chats={chats || []} handleUserSelectorDialogOpen={handleUserSelectorDialogOpen} isOnline={isOnline}/>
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
                        />
                    )}
                </div>

                <UserSelectorDialog
                    isOpen={isUserSelectionDrawerOpen}
                    onClose={() => setIsUserSelectionDrawerOpen(false)}
                    preSelecteedUserIds={preSelectedUserIds}
                    avoidUserIds={avoidUserIds}
                    confirmUsersSelection={handleGroupAction}
                />
            </div>
        </div>
    );
};

export default Chat;
