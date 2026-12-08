export const USER_STATUS = Object.freeze({
    NOT_VERIFIED: "Not Verified",
    ACTIVE: "Active",
    SUSPENDED: 'Suspended',
    INACTIVE: "Inactive",
    DELETED: 'Deleted',
    BANNED: "Banned"
});

/**
 * Valid target statuses shown in admin UserEdit select for each current status.
 * Includes the current status itself so Radix Select always displays a valid label.
 */
export const USER_STATUS_TRANSITIONS = Object.freeze({
    [USER_STATUS.NOT_VERIFIED]: [USER_STATUS.NOT_VERIFIED, USER_STATUS.BANNED],
    [USER_STATUS.ACTIVE]: [USER_STATUS.ACTIVE, USER_STATUS.SUSPENDED, USER_STATUS.BANNED],
    [USER_STATUS.SUSPENDED]: [USER_STATUS.SUSPENDED, USER_STATUS.ACTIVE, USER_STATUS.BANNED],
    [USER_STATUS.INACTIVE]: [USER_STATUS.INACTIVE, USER_STATUS.ACTIVE, USER_STATUS.SUSPENDED, USER_STATUS.BANNED],
    [USER_STATUS.BANNED]: [USER_STATUS.BANNED, USER_STATUS.ACTIVE],
    [USER_STATUS.DELETED]: [USER_STATUS.DELETED],
});

export const getValidUserTargetStatuses = (currentStatus) => {
    if (!currentStatus) {
        return [USER_STATUS.ACTIVE, USER_STATUS.SUSPENDED, USER_STATUS.BANNED];
    }
    return USER_STATUS_TRANSITIONS[currentStatus] || [currentStatus];
};
