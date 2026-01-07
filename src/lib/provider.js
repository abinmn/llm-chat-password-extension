/**
 * Base class for Chat Providers.
 */
class ChatProvider {
    constructor() {
        if (new.target === ChatProvider) {
            throw new TypeError("Cannot construct ChatProvider instances directly");
        }
    }

    /**
     * Checks if the current URL/Page is supported by this provider.
     * @returns {boolean}
     */
    isCurrentPage() {
        throw new Error("Method 'isCurrentPage()' must be implemented.");
    }

    /**
     * Returns the selector for the chat list items in the sidebar.
     * @returns {string}
     */
    getSidebarItemSelector() {
        throw new Error("Method 'getSidebarItemSelector()' must be implemented.");
    }

    /**
     * Extracts the unique ID of the chat from the sidebar element.
     * @param {HTMLElement} element
     * @returns {string|null}
     */
    getChatIdFromElement(element) {
        throw new Error("Method 'getChatIdFromElement()' must be implemented.");
    }

    /**
     * Extracts the unique ID of the chat from the current URL.
     * @returns {string|null}
     */
    getChatIdFromUrl() {
        throw new Error("Method 'getChatIdFromUrl()' must be implemented.");
    }

    /**
     * Injects a lock icon into the sidebar element.
     * @param {HTMLElement} element
     */
    injectLockIcon(element) {
        throw new Error("Method 'injectLockIcon()' must be implemented.");
    }

    /**
     * Removes lock icon from the sidebar element.
     * @param {HTMLElement} element
     */
    removeLockIcon(element) {
         // Default implementation if common class is used
         const icon = element.querySelector('.chat-locker-icon');
         if (icon) icon.remove();
    }

    /**
     * Returns the selector for the main chat content area to hide/blur.
     * @returns {string}
     */
    getMainContentSelector() {
        throw new Error("Method 'getMainContentSelector()' must be implemented.");
    }
}

// Make it available globally in the content script context
window.ChatProvider = ChatProvider;
