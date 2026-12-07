const { IS_REQUIRED, lengthValidationMessage } = require('../utils/Messages');
const { CHAT_TYPE, CHAT_STATUS } = require('../utils/Enum');
const { baseFields, baseOptions } = require('./BaseModel');

module.exports = (sequelize, DataTypes) => {
    const Chat = sequelize.define('Chat',
        {
            ...baseFields(DataTypes),

            type: {
                type: DataTypes.ENUM(...Object.values(CHAT_TYPE)),
                allowNull: false,
                validate: {
                    notNull: { msg: IS_REQUIRED },
                }
            },

            status: {
                type: DataTypes.STRING(16),
                allowNull: false,
                defaultValue: CHAT_STATUS.OPEN,
                validate: {
                    notNull: { msg: IS_REQUIRED },
                    isIn: [Object.values(CHAT_STATUS)],
                }
            },

            assignedTo: {
                type: DataTypes.UUID,
                allowNull: true,
                field: 'assigned_to',
            },

            createdBy: {
                type: DataTypes.UUID,
                allowNull: true,
                field: 'created_by',
            },

            orderId: {
                type: DataTypes.UUID,
                allowNull: true,
                field: 'order_id',
            },

            closedAt: {
                type: DataTypes.DATE,
                allowNull: true,
                field: 'closed_at',
            },

            closedBy: {
                type: DataTypes.UUID,
                allowNull: true,
                field: 'closed_by',
            },

            name: {
                type: DataTypes.STRING,
                allowNull: true,
                validate: {
                    len: {
                        args: [1, 63],
                        msg: lengthValidationMessage(1, 63)
                    },
                }
            },

            image: {
                type: DataTypes.STRING,
                allowNull: true,
                validate: {
                    len: {
                        args: [1, 511],
                        msg: lengthValidationMessage(1, 511)
                    },
                }
            },

            lastMessage: {
                type: DataTypes.TEXT,
                allowNull: true,
                field: 'last_message'
            },

            lastSent: {
                type: DataTypes.DATE,
                defaultValue: DataTypes.NOW,
                allowNull: true,
                field: 'last_sent'
            },

            lastSenderId: {
                type: DataTypes.UUID,
                allowNull: true,
                field: 'last_sender_id'
            },
        },
        baseOptions('chats')
    );

    Chat.associate = models => {
        Chat.hasMany(models.ChatParticipant, { foreignKey: 'chatId', as: 'Participants' });
        Chat.hasMany(models.Message, { foreignKey: 'chatId', as: 'Messages' });
        Chat.hasMany(models.ConversationEvent, { foreignKey: 'chatId', as: 'Events' });
    };

    return Chat;
};
