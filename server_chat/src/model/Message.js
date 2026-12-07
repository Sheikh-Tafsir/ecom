const { IS_REQUIRED } = require('../utils/Messages');
const { CONTENT_TYPE } = require('../utils/Enum');
const { baseFields, baseOptions } = require('./BaseModel');

module.exports = (sequelize, DataTypes) => {
    const Message = sequelize.define('Message',
        {
            ...baseFields(DataTypes),

            chatId: {
                type: DataTypes.UUID,
                allowNull: false,
                field: 'chat_id',
                validate: {
                    notNull: { msg: IS_REQUIRED },
                },
            },

            content: {
                type: DataTypes.TEXT,
                allowNull: false,
                validate: {
                    notNull: { msg: IS_REQUIRED },
                }
            },

            contentType: {
                type: DataTypes.STRING(32),
                allowNull: false,
                defaultValue: CONTENT_TYPE.TEXT,
                field: 'content_type',
                validate: {
                    notNull: { msg: IS_REQUIRED },
                    isIn: [Object.values(CONTENT_TYPE)],
                }
            },

            senderId: {
                type: DataTypes.UUID,
                allowNull: true,
                field: 'sender_id',
            },

            clientId: {
                type: DataTypes.UUID,
                allowNull: true,
                field: 'client_id',
            },
        },
        baseOptions('messages')
    );

    // Define associations
    Message.associate = models => {
        Message.belongsTo(models.Chat, { foreignKey: 'chatId', as: 'Chat' });
        Message.hasMany(models.MessageReceipt, { foreignKey: 'messageId', as: 'MessageReceipts' });
    };

    return Message;
};
