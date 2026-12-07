const { generateUuidV7 } = require('../utils/UuidUtils');
const { IS_REQUIRED } = require('../utils/Messages');

module.exports = (sequelize, DataTypes) => {
    const ConversationEvent = sequelize.define(
        'ConversationEvent',
        {
            id: {
                type: DataTypes.UUID,
                primaryKey: true,
                defaultValue: () => generateUuidV7(),
            },
            chatId: {
                type: DataTypes.UUID,
                allowNull: false,
                field: 'chat_id',
                validate: {
                    notNull: { msg: IS_REQUIRED },
                },
            },
            actorId: {
                type: DataTypes.UUID,
                allowNull: true,
                field: 'actor_id',
            },
            eventType: {
                type: DataTypes.STRING(48),
                allowNull: false,
                field: 'event_type',
                validate: {
                    notNull: { msg: IS_REQUIRED },
                },
            },
            targetId: {
                type: DataTypes.UUID,
                allowNull: true,
                field: 'target_id',
            },
            metadata: {
                type: DataTypes.TEXT,
                allowNull: true,
            },
            createdAt: {
                type: DataTypes.DATE,
                allowNull: false,
                defaultValue: DataTypes.NOW,
                field: 'created_at',
            },
        },
        {
            tableName: 'conversation_events',
            timestamps: true,
            createdAt: 'created_at',
            updatedAt: false,
        }
    );

    ConversationEvent.associate = (models) => {
        ConversationEvent.belongsTo(models.Chat, { foreignKey: 'chatId', as: 'Chat' });
    };

    return ConversationEvent;
};
