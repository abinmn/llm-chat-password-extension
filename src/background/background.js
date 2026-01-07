// background.js

// Initialize Context Menus
chrome.runtime.onInstalled.addListener(() => {
    chrome.contextMenus.create({
        id: "toggle-lock",
        title: "Lock/Unlock Conversation",
        contexts: ["all"] // specific filtering done via message passing or checks
    });
});

// Store authenticated state in memory (cleared on browser restart)
// Map<TabId, boolean>
const authenticatedTabs = new Map();

// Helper to check password
async function checkPassword(password) {
    const stored = await chrome.storage.local.get(['masterPasswordHash']);
    if (!stored.masterPasswordHash) return false; // No password set yet

    // Simple hash function mirroring the one in options.js
    const msgBuffer = new TextEncoder().encode(password);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

    return hashHex === stored.masterPasswordHash;
}

// Handle Messages
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'CHECK_PASSWORD') {
        checkPassword(message.password).then(isValid => {
            if (isValid && sender.tab) {
                authenticatedTabs.set(sender.tab.id, true);
            }
            sendResponse({ valid: isValid });
        });
        return true; // Async response
    }

    if (message.type === 'IS_TAB_AUTHENTICATED') {
        const isAuthenticated = sender.tab ? authenticatedTabs.get(sender.tab.id) : false;
        sendResponse({ authenticated: !!isAuthenticated });
    }

    if (message.type === 'LOGOUT_TAB') {
        if (sender.tab) {
            authenticatedTabs.delete(sender.tab.id);
        }
    }

    if (message.type === 'LOCK_TOGGLE_REQUEST') {
        // Content script tells us which chat ID was right-clicked
        const chatId = message.chatId;
        toggleLockState(chatId).then(newState => {
             sendResponse({ locked: newState });
        });
        return true;
    }
});

// Handle Context Menu Click
chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId === "toggle-lock") {
        // We need to ask the content script which chat was clicked.
        // Or better, the content script has already 'selected' it via right click.
        chrome.tabs.sendMessage(tab.id, { type: 'CONTEXT_MENU_CLICKED' });
    }
});

// Cleanup on tab close
chrome.tabs.onRemoved.addListener((tabId) => {
    authenticatedTabs.delete(tabId);
});

// Cleanup on navigation?
// Requirement: "If user closes, refreshes or navigate to any other page, they'll have to enter the password again."
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    if (changeInfo.status === 'loading') {
        // If it's a refresh or navigation, we invalidate.
        // However, standard SPA navigation (pushState) might not trigger this fully or we might want to keep it if it's same SPA session?
        // Requirement says "refreshes or navigate to any other page".
        // Use a simple rule: if the top-level frame navigates, revoke.
        authenticatedTabs.delete(tabId);
    }
});


async function toggleLockState(chatId) {
    if (!chatId) return false;
    const data = await chrome.storage.local.get(['lockedChats']);
    let lockedChats = data.lockedChats || [];

    const index = lockedChats.indexOf(chatId);
    let isLocked = false;

    if (index > -1) {
        // Unlock
        lockedChats.splice(index, 1);
        isLocked = false;
    } else {
        // Lock
        lockedChats.push(chatId);
        isLocked = true;
    }

    await chrome.storage.local.set({ lockedChats });
    return isLocked;
}
