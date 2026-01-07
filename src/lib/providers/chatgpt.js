/**
 * ChatGPT Implementation of ChatProvider
 */
class ChatGPTProvider extends ChatProvider {
    isCurrentPage() {
        return window.location.hostname.includes('chatgpt.com') ||
               window.location.hostname.includes('openai.com') ||
               // For testing
               (window.location.protocol === 'file:' && document.title.includes('ChatGPT')) ||
               (window.location.hostname === 'localhost' && document.title.includes('ChatGPT'));
    }

    getSidebarItemSelector() {
        // ChatGPT's selectors change often. We'll target the anchor tags in the sidebar nav.
        // This is a best-effort selector based on current structure or generic enough attributes.
        // Often: nav > div > div > ol > li
        // Or simply looking for links that match /c/ or just links in the sidebar.
        return 'nav a[href^="/c/"], nav a[href^="/chat/"], .mock-sidebar-item'; // Added mock selector
    }

    getChatIdFromElement(element) {
        // Extract ID from href
        // href might be "/c/uuid" or "/chat/uuid"
        const href = element.getAttribute('href');
        if (!href) return null;

        // Match UUID pattern
        const match = href.match(/\/c\/([a-zA-Z0-9-]+)/) || href.match(/\/chat\/([a-zA-Z0-9-]+)/);
        if (match) return match[1];

        // Fallback for testing with plain IDs or hashes
        if (href.startsWith('#')) return href.substring(1);

        return null;
    }

    getChatIdFromUrl() {
        const path = window.location.pathname;
        const match = path.match(/\/c\/([a-zA-Z0-9-]+)/) || path.match(/\/chat\/([a-zA-Z0-9-]+)/);
        if (match) return match[1];

        // For testing
        if (window.location.hash) return window.location.hash.substring(1);

        return null;
    }

    injectLockIcon(element) {
        if (element.querySelector('.chat-locker-icon')) return;

        const icon = document.createElement('span');
        icon.className = 'chat-locker-icon';
        icon.innerHTML = '🔒';
        icon.style.marginLeft = '5px';
        icon.style.fontSize = '12px';

        // Attempt to append next to the title text if possible, otherwise just append to the element
        // ChatGPT items usually have a div with text.
        // We will just append to the element for now.
        element.style.position = 'relative';
        icon.style.position = 'absolute';
        icon.style.right = '10px';
        icon.style.top = '50%';
        icon.style.transform = 'translateY(-50%)';

        element.appendChild(icon);
    }

    getMainContentSelector() {
        // ChatGPT main chat area
        return 'main, .mock-main-content';
    }
}

window.ChatGPTProvider = ChatGPTProvider;
