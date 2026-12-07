import React, {useEffect, useMemo, useState} from "react"
import {Search, X} from "lucide-react"

import {Button} from "@/components/ui/button"
import {Checkbox} from "@/components/ui/checkbox"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"
import {Input} from "@/components/ui/input"
import {Avatar, AvatarFallback, AvatarImage} from "@/components/ui/avatar"
import {Badge} from "@/components/ui/badge"
import {ButtonLoading} from "@/components/common/ButtonLoading";
import {REGULAR_ACTION} from "@/constants/app.constants";
import {img, alt} from "@/utils/DisplayUtils";
import {Skeleton} from "@/components/ui/skeleton";
import {useStoreTeamDirectory} from "./hooks/useSupportQueue";
import {useUserStore} from "@/store/useUserStore";

const UserSelectorDialog = ({isOpen, onClose, preSelecteedUserIds, avoidUserIds, confirmUsersSelection}) => {
    const [open, setOpen] = useState(isOpen);
    const [searchTerm, setSearchTerm] = useState("")
    const [selectedUsers, setSelectedUsers] = useState([]);
    const [errorMessage, setErrorMessage] = useState("");
    const [isButtonLoading, setIsButtonLoading] = useState(false);
    const currentUserId = useUserStore((state) => state.user?.id);

    const {teamDirectory: users, isLoading} = useStoreTeamDirectory({
        enabled: open,
        excludeUserId: currentUserId,
    });

    useEffect(() => {
        if (!preSelecteedUserIds || preSelecteedUserIds.length == 0 || !users || users.length == 0) return;

        const usersToPreselect = users.filter((user) =>
            user?.id && preSelecteedUserIds.includes(user.id) && !avoidUserIds?.includes(user.id)
        );
        setSelectedUsers(usersToPreselect);
    }, [preSelecteedUserIds, users, avoidUserIds]);

    const clearValues = () => {
        setSearchTerm("");
        setSelectedUsers([]);
        setErrorMessage("");
        setIsButtonLoading(false);
    }

    useEffect(() => {
        setOpen(isOpen);

        if (!isOpen) {
            const timer = setTimeout(() => {
                clearValues();
            }, 100);
            return () => clearTimeout(timer);
        }
        return undefined;
    }, [isOpen]);

    const filteredUsers = useMemo(() => {
        const normalizedQuery = searchTerm.trim().toLowerCase();
        return users.filter(
            (user) =>
                !avoidUserIds?.includes(user.id) &&
                (!normalizedQuery || String(user.name || "").toLowerCase().includes(normalizedQuery))
        );
    }, [users, avoidUserIds, searchTerm]);

    // Handle user selection
    const handleUserToggle = (user) => {
        if (!user?.id) {
            return;
        }

        setSelectedUsers((prev) => {
            const isSelected = prev.some((u) => u.id == user.id)
            if (isSelected) {
                return prev.filter((u) => u.id !== user.id)
            } else {
                return [...prev, user]
            }
        })
    }

    // Remove selected user
    const removeSelectedUser = (userId) => {
        setSelectedUsers((prev) => prev.filter((u) => u.id !== userId))
    }

    // Clear all selections
    const clearAllSelections = () => {
        setSelectedUsers([])
    }

    // Handle confirm selection
    const handleConfirm = async () => {
        if (selectedUsers.length + (avoidUserIds?.length || 0) < 2) {
            setErrorMessage("Atleast choose 2 person");
            return;
        }
        setIsButtonLoading(true);
        try {
            const users = selectedUsers.map(user => ({
                id: user.id,
                name: user.name
            }));

            await confirmUsersSelection(users, (avoidUserIds?.length || 0) == 0 ? REGULAR_ACTION.CREATE : REGULAR_ACTION.UPDATE);
        } finally {
            setIsButtonLoading(false);
        }
    }

    const handleCancel = () => {
        onClose();
    }

    const handleOpenChange = (val) => {
        setOpen(val);
        if (!val) onClose();
    }

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent className="w-[calc(100%-2rem)] max-w-md max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Select Store Staff</DialogTitle>
                    <DialogDescription>Search and select admins or delivery personnel for this staff group chat.</DialogDescription>
                </DialogHeader>

                <div className="space-y-4">
                    {/* Search Input */}
                    <div className="relative">
                        <Search
                            className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground"/>
                        <Input
                            placeholder="Search store team..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="pl-10"
                        />
                    </div>
                    {errorMessage && <p className="text-red-500 text-sm">{errorMessage}</p>}

                    {/* Selected Users Display */}
                    {selectedUsers.length > 0 && (
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <span className="text-sm font-medium">Selected ({selectedUsers.length})</span>
                                <Button type="button" variant="ghost" size="sm" onClick={clearAllSelections}
                                        className="h-auto p-1 text-xs">
                                    Clear all
                                </Button>
                            </div>
                            <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto">
                                {selectedUsers.map((user) => (
                                    <Badge key={user.id} variant="secondary" className="gap-1 max-w-full">
                                        <span className="truncate">{user.name}</span>
                                        <X
                                            className="h-3 w-3 cursor-pointer hover:text-destructive"
                                            onClick={() => removeSelectedUser(user.id)}
                                        />
                                    </Badge>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* User List */}
                    <div className="max-h-60 overflow-y-auto space-y-2">
                        {isLoading ? (
                            <div className="space-y-2 py-1">
                                {[1, 2, 3].map((idx) => (
                                    <div key={idx} className="flex items-center space-x-3 p-2">
                                        <Skeleton className="h-4 w-4 rounded"/>
                                        <Skeleton className="h-8 w-8 rounded-full"/>
                                        <Skeleton className="h-4 flex-1"/>
                                    </div>
                                ))}
                            </div>
                        ) : filteredUsers.length == 0 ? (
                            <div className="text-center py-4 text-muted-foreground text-sm">No users found</div>
                        ) : (
                            filteredUsers.map((user) => {
                                const isSelected = selectedUsers.some((u) => u.id == user.id)
                                return (
                                    <div
                                        key={user.id}
                                        className="flex items-center space-x-3 p-2 rounded-lg hover:bg-muted cursor-pointer"
                                        onClick={() => handleUserToggle(user)}
                                    >
                                        <Checkbox checked={isSelected} onCheckedChange={() => handleUserToggle(user)}/>
                                        <Avatar className="h-8 w-8">
                                            <AvatarImage src={img(user.image)} alt={alt(user.name)}/>
                                            <AvatarFallback>
                                                {user.name
                                                    ? user.name.split(" ").map((n) => n[0]).join("")
                                                    : "U"}
                                            </AvatarFallback>
                                        </Avatar>
                                        <div className="flex-1 min-w-0 flex items-center gap-2">
                                            <p className="text-sm font-medium truncate">{user.name}</p>
                                            {user.roleLabel && (
                                                <Badge variant="outline" className="text-[10px] font-medium px-1.5 py-0 h-5 shrink-0">
                                                    {user.roleLabel}
                                                </Badge>
                                            )}
                                        </div>
                                    </div>
                                )
                            })
                        )}
                    </div>
                </div>

                <DialogFooter className="gap-2">
                    <Button type="button" variant="outline" onClick={() => handleCancel()}>
                        Cancel
                    </Button>
                    {isButtonLoading ?
                        <ButtonLoading/>
                        :
                        <Button type="button" onClick={handleConfirm} disabled={selectedUsers.length == 0}>
                            Confirm ({selectedUsers.length})
                        </Button>
                    }
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}

export default React.memo(UserSelectorDialog)