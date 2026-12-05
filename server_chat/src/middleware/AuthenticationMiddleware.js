const {ACCESS_TOKEN_REQUIRED, ACCESS_TOKEN_INVALID} = require('../utils/Messages');
const RuntimeError = require("../common/RuntimeError");
const {logger} = require("../config/logger");
const {parseAccessToken} = require("../service/JwtService");
const {ensureTokenNotRevoked, TokenRevocationError} = require("../service/TokenRevocationService");
const REQUEST_ID_HEADER = "X-Request-Id";
const AUTHORIZATION_HEADER = "Authorization";

const AuthenticationMiddleware = async (req, res, next) => {
    const requestId = req.header(REQUEST_ID_HEADER);
    logger.info(`Request ID: ${requestId}`);

    const authHeader = req.header(AUTHORIZATION_HEADER);
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        logger.debug("No auth token found in request headers");
        return next(new RuntimeError(401, ACCESS_TOKEN_REQUIRED));
    }

    const token = authHeader.split(' ')[1];

    let decoded;
    try {
        decoded = parseAccessToken(token);
    } catch (err) {
        logger.error("Invalid or expired JWT token", err);
        return next(new RuntimeError(401, ACCESS_TOKEN_INVALID));
    }

    try {
        await ensureTokenNotRevoked(decoded, 'HTTP');
        req.user = decoded;
        next();
    } catch (err) {
        if (err instanceof TokenRevocationError) {
            return next(new RuntimeError(err.status, err.status === 503 ? err.message : ACCESS_TOKEN_INVALID));
        }
        return next(new RuntimeError(401, ACCESS_TOKEN_INVALID));
    }
};

module.exports = AuthenticationMiddleware;
