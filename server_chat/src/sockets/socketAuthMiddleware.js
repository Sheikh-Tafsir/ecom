const {ACCESS_TOKEN_REQUIRED, ACCESS_TOKEN_INVALID} = require("../utils/Messages");
const {parseAccessToken} = require("../service/JwtService");
const {ensureTokenNotRevoked, TokenRevocationError} = require("../service/TokenRevocationService");
const {logger} = require("../config/logger");

const socketAuthMiddleware = async (socket, next) => {
    try {
        const token = socket.handshake.auth?.token;
        if (!token) {
            logger.error("Access token is required for socket connection.");

            // Use "Unauthorized" so client connect_error handler triggers token refresh retry
            const error = new Error("Unauthorized");
            error.data = {
                status: 401,
                error: ACCESS_TOKEN_REQUIRED
            };

            return next(error);
        }

        const user = parseAccessToken(token);
        await ensureTokenNotRevoked(user, 'socket');

        socket.user = user;
        socket.data.user = socket.user;

        next();
    } catch (err) {
        if (err instanceof TokenRevocationError && err.status === 503) {
            const error = new Error(err.message);
            error.data = {
                status: 503,
                error: 'Service temporarily unavailable'
            };
            return next(error);
        }

        logger.error("Invalid or revoked socket access token:", err.message);

        // Use "Unauthorized" so client connect_error handler triggers token refresh retry
        const error = new Error("Unauthorized");
        error.data = {
            status: 401,
            error: ACCESS_TOKEN_INVALID
        };

        return next(error);
    }
};

module.exports = socketAuthMiddleware;
