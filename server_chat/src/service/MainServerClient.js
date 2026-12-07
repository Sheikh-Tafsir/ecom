const axios = require('axios');
const { logger } = require('../config/logger');

/**
 * MainServerClient — Internal HTTP Client for Main Server RPC
 *
 * Centralizes machine-to-machine internal authentication (X-Internal-Service-Key),
 * base URL configuration, timeouts, and error handling for inter-service communication.
 */
class MainServerClient {
    get baseUrl() {
        return process.env.MAIN_SERVICE_URL;
    }

    get internalServiceKey() {
        return process.env.INTERNAL_SERVICE_KEY;
    }

    get defaultTimeoutMs() {
        return 5000;
    }

    /**
     * Build standard headers for internal inter-service requests.
     * @private
     * @param {string} [token] - Optional user Bearer token for contextual requests
     * @returns {Record<string, string>}
     */
    _buildHeaders(token) {
        const headers = {
            'Content-Type': 'application/json',
        };

        if (this.internalServiceKey) {
            headers['X-Internal-Service-Key'] = this.internalServiceKey;
        }

        if (token) {
            headers['Authorization'] = token.startsWith('Bearer ') ? token : `Bearer ${token}`;
        }

        return headers;
    }

    /**
     * Fetch a batch of user profiles from Main Server by their IDs.
     * @param {string[]} userIds - Array of user UUIDs
     * @param {string} [token] - Optional JWT token
     * @returns {Promise<Array<{ id: string, name: string, image: string|null, email: string|null }>>}
     */
    async fetchUsersBatch(userIds, token) {
        if (!Array.isArray(userIds) || userIds.length === 0) {
            return [];
        }

        try {
            const url = `${this.baseUrl}/internal/users/batch`;
            const response = await axios.post(
                url,
                userIds,
                {
                    headers: this._buildHeaders(token),
                    timeout: this.defaultTimeoutMs,
                }
            );

            const data = response.data?.data || response.data;
            return Array.isArray(data) ? data : [];
        } catch (err) {
            logger.warn(`MainServerClient: Failed to fetch users batch from ${this.baseUrl}/internal/users/batch: ${err.message}`);
            return [];
        }
    }

    /**
     * Verify whether a user is authorized to subscribe to live tracking for an order.
     * Fails closed (false) on errors.
     * @param {string} orderId - Order UUID
     * @param {string} userId - Requesting user UUID
     * @returns {Promise<boolean>}
     */
    async checkOrderTrackingAccess(orderId, userId) {
        if (!orderId || !userId) {
            return false;
        }

        try {
            const url = `${this.baseUrl}/internal/orders/${encodeURIComponent(orderId)}/tracking-access`;
            const response = await axios.get(url, {
                params: { userId },
                headers: this._buildHeaders(),
                timeout: this.defaultTimeoutMs,
            });
            return Boolean(response.data?.data);
        } catch (err) {
            logger.warn(`MainServerClient: Failed tracking access check for order ${orderId}: ${err.message}`);
            return false;
        }
    }

    /**
     * Fetch user active state and granted permissions for role verification (e.g. support reassign).
     * @param {string} userId - Target user UUID
     * @returns {Promise<{ id: string, name: string, image: string|null, active: boolean, permissions: string[] }|null>}
     */
    async fetchUserAccess(userId) {
        if (!userId) {
            return null;
        }

        try {
            const url = `${this.baseUrl}/internal/users/${encodeURIComponent(userId)}/access`;
            const response = await axios.get(url, {
                headers: this._buildHeaders(),
                timeout: this.defaultTimeoutMs,
            });
            return response.data?.data || null;
        } catch (err) {
            logger.warn(`MainServerClient: Failed to fetch user access for ${userId}: ${err.message}`);
            return null;
        }
    }

    /**
     * Fetch order customer and assigned delivery person metadata from Main Server.
     * @param {string} orderId - Order UUID
     * @returns {Promise<{ orderId: string, customerId: string, customerName: string, deliveryManId: string|null, deliveryManName: string|null, status: string, deliveryChatClosed: boolean }|null>}
     */
    async fetchOrderDeliveryParticipants(orderId) {
        if (!orderId) {
            return null;
        }

        try {
            const url = `${this.baseUrl}/internal/orders/${encodeURIComponent(orderId)}/delivery-participants`;
            const response = await axios.get(url, {
                headers: this._buildHeaders(),
                timeout: this.defaultTimeoutMs,
            });
            return response.data?.data || null;
        } catch (err) {
            logger.warn(`MainServerClient: Failed to fetch delivery participants for order ${orderId}: ${err.message}`);
            return null;
        }
    }
}

module.exports = new MainServerClient();
