// content.js

// --- State & Config ---
let currentProvider = null;
let inactivityTimeoutMinutes = 30; // default
let inactivityTimer = null;
let lastRightClickedChatId = null;
let currentlyLockedChatIds = []; // Sync with storage
let isAuthenticated = false; // Local cache of auth state

// --- Initialization ---

async function init() {
    // 1. Identify Provider
    if (new window.ChatGPTProvider().isCurrentPage()) {
        currentProvider = new window.ChatGPTProvider();
        console.log("ChatLocker: ChatGPT detected.");
    } else {
        console.log("ChatLocker: No supported provider detected.");
        return;
    }

    // 2. Load Config
    const config = await chrome.storage.local.get(['inactivityTimeout', 'lockedChats']);
    if (config.inactivityTimeout) inactivityTimeoutMinutes = config.inactivityTimeout;
    if (config.lockedChats) currentlyLockedChatIds = config.lockedChats;

    // 3. Setup Listeners
    setupInactivityTimer();
    setupUrlMonitor();
    setupSidebarObserver();

    // 4. Initial Check
    checkCurrentPageLock();

    // TESTING HELPER: Expose ID
    document.body.setAttribute('data-extension-id', chrome.runtime.id);
}

// --- Logic ---

function setupInactivityTimer() {
    const resetTimer = () => {
        if (inactivityTimer) clearTimeout(inactivityTimer);
        inactivityTimer = setTimeout(() => {
            console.log("ChatLocker: Inactivity timeout.");
            lockSession();
        }, inactivityTimeoutMinutes * 60 * 1000);
    };

    window.addEventListener('mousemove', resetTimer);
    window.addEventListener('keydown', resetTimer);
    window.addEventListener('click', resetTimer);
    window.addEventListener('scroll', resetTimer);

    resetTimer(); // Start
}

function lockSession() {
    isAuthenticated = false;
    chrome.runtime.sendMessage({ type: 'LOGOUT_TAB' });
    checkCurrentPageLock();
}

function setupUrlMonitor() {
    // Check on navigation
    let lastUrl = location.href;
    new MutationObserver(() => {
        const url = location.href;
        if (url !== lastUrl) {
            lastUrl = url;
            checkCurrentPageLock();
        }
    }).observe(document, { subtree: true, childList: true });
}

async function checkCurrentPageLock() {
    const chatId = currentProvider.getChatIdFromUrl();
    if (!chatId) return; // Not on a specific chat page

    // Check if locked
    const isLocked = currentlyLockedChatIds.includes(chatId);
    if (isLocked) {
        // Check if authenticated
        const response = await chrome.runtime.sendMessage({ type: 'IS_TAB_AUTHENTICATED' });
        isAuthenticated = response.authenticated;

        if (!isAuthenticated) {
            showLockOverlay();
        } else {
            removeLockOverlay();
        }
    } else {
        removeLockOverlay();
    }
}

// --- UI: Overlay ---

function showLockOverlay() {
    if (document.getElementById('chat-locker-overlay')) return;

    // Hide Main Content (Visual Blur/Remove)
    // NOTE: We do a hard overlay.
    // Also try to hide the main element to prevent screen readers / devtools snooping slightly better
    const mainSelector = currentProvider.getMainContentSelector();
    const mainEl = document.querySelector(mainSelector);
    if (mainEl) mainEl.style.filter = 'blur(10px)';

    const overlay = document.createElement('div');
    overlay.id = 'chat-locker-overlay';
    overlay.className = 'chat-locker-overlay';

    overlay.innerHTML = `
        <div class="chat-locker-modal">
            <h2>Chat Locked</h2>
            <p>Enter Master Password to unlock.</p>
            <input type="password" id="locker-password" placeholder="Password" autofocus>
            <button id="locker-unlock-btn">Unlock</button>
            <div id="locker-error" class="chat-locker-error"></div>
        </div>
    `;

    document.body.appendChild(overlay);

    // Stop propagation of events to underlying page
    overlay.addEventListener('click', e => e.stopPropagation());
    overlay.addEventListener('contextmenu', e => e.stopPropagation());

    // Bind Logic
    const btn = document.getElementById('locker-unlock-btn');
    const input = document.getElementById('locker-password');
    const errorMsg = document.getElementById('locker-error');

    const submit = async () => {
        const pwd = input.value;
        const resp = await chrome.runtime.sendMessage({ type: 'CHECK_PASSWORD', password: pwd });
        if (resp.valid) {
            isAuthenticated = true;
            removeLockOverlay();
        } else {
            errorMsg.textContent = 'Incorrect password.';
        }
    };

    btn.addEventListener('click', submit);
    input.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') submit();
    });
}

function removeLockOverlay() {
    const overlay = document.getElementById('chat-locker-overlay');
    if (overlay) overlay.remove();

    const mainSelector = currentProvider.getMainContentSelector();
    const mainEl = document.querySelector(mainSelector);
    if (mainEl) mainEl.style.filter = '';
}

// --- Sidebar & Context Menu ---

function setupSidebarObserver() {
    // Observe sidebar for changes to inject icons
    // We try to target the specific sidebar container if possible, or debounce the body observer.

    let debounceTimer;
    const debouncedRefresh = () => {
        if (debounceTimer) clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
            refreshSidebarIcons();
        }, 200); // 200ms debounce
    };

    const observer = new MutationObserver((mutations) => {
        // Optimization: Ignore mutations that are just text changes in the main chat area?
        // For now, simple debounce is sufficient to prevent high CPU usage during streaming.
        debouncedRefresh();
    });

    // Ideally we would scope this to the sidebar element.
    // Since selectors change, we observe body but debounce.
    observer.observe(document.body, { childList: true, subtree: true });
}

function refreshSidebarIcons() {
    const selector = currentProvider.getSidebarItemSelector();
    const items = document.querySelectorAll(selector);

    items.forEach(item => {
        const chatId = currentProvider.getChatIdFromElement(item);
        if (chatId && currentlyLockedChatIds.includes(chatId)) {
            currentProvider.injectLockIcon(item);
        } else {
            currentProvider.removeLockIcon(item);
        }

        // Attach right-click listener for identifying context
        if (!item.dataset.chatLockerBound) {
            item.addEventListener('contextmenu', (e) => {
                lastRightClickedChatId = currentProvider.getChatIdFromElement(e.currentTarget);
                console.log("Right clicked chat:", lastRightClickedChatId);
                // We don't prevent default, we let the native menu appear (which will include our item)
            });
            item.dataset.chatLockerBound = "true";
        }
    });
}

// Listen for Context Menu command from Background
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.type === 'CONTEXT_MENU_CLICKED') {
        if (lastRightClickedChatId) {
            chrome.runtime.sendMessage({
                type: 'LOCK_TOGGLE_REQUEST',
                chatId: lastRightClickedChatId
            }, (response) => {
                // Update local state immediately for UI responsiveness
                if (response.locked) {
                    if (!currentlyLockedChatIds.includes(lastRightClickedChatId)) {
                        currentlyLockedChatIds.push(lastRightClickedChatId);
                    }
                } else {
                    currentlyLockedChatIds = currentlyLockedChatIds.filter(id => id !== lastRightClickedChatId);
                }
                refreshSidebarIcons();
                // If we just locked the *current* page, lock it.
                checkCurrentPageLock();
            });
        }
    }
});

// Listen for storage changes (sync tabs)
chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local') {
        if (changes.lockedChats) {
            currentlyLockedChatIds = changes.lockedChats.newValue || [];
            refreshSidebarIcons();
            checkCurrentPageLock();
        }
        if (changes.inactivityTimeout) {
            inactivityTimeoutMinutes = changes.inactivityTimeout.newValue;
        }
    }
});

// Init
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
