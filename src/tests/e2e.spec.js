// tests/e2e.spec.js
const { test, expect, chromium } = require('@playwright/test');
const path = require('path');

test.describe('Chat Locker Extension', () => {
    let browserContext;
    let page;
    let extensionId;

    test.beforeAll(async () => {
        // Path to the extension
        const pathToExtension = path.join(__dirname, '..', '..'); // repo root

        // Launch browser with extension
        // We will attempt to use 'headless=new' which supports extensions better.
        // Note: In some restricted environments, extension loading might still fail if there's no display at all
        // and background pages can't be created.

        browserContext = await chromium.launchPersistentContext('', {
            headless: false, // Try false again but we know it might fail if no X server.
            // If we must use headless, we rely on 'headless=new'
            // But the error "Missing X server" came from headless: false.
            // So we MUST use headless: true.

            // Revert to headless: true but ensure args are perfect.
            headless: true,
            args: [
                `--disable-extensions-except=${pathToExtension}`,
                `--load-extension=${pathToExtension}`,
                // '--headless=new' // This is implied by headless: true in recent versions, but explicit is good.
            ]
        });

        // Wait a bit for extension to load
        await new Promise(r => setTimeout(r, 1000));

        browserContext.on('page', page => {
            page.on('console', msg => console.log(`[Browser Console] ${msg.text()}`));
            page.on('pageerror', err => console.log(`[Browser PageError] ${err}`));
        });
    });

    test.afterAll(async () => {
        if (browserContext) await browserContext.close();
    });

    test('Full E2E Flow', async () => {
        // 1. Open Options Page (We need to find its URL or try to open it via chrome-extension:// scheme if we knew ID)
        // Easier: Open the mock page and right click -> it won't help set password.
        // We MUST set the password first.

        // WORKAROUND: In headless mode with Playwright, getting the extension ID is tricky if background pages are hidden or delayed.
        // But we have permissions to localhost.
        // We can just open the Options page using a known ID? No, ID is random.
        // We can get the ID from a loaded page if it injected something? No.

        // Workaround: We can't rely on `serviceWorkers()` in some headless environments if it's slow to start.
        // But we DO know that the extension background page URL follows a pattern if we can get the ID.
        // We can get the ID by loading a page that the extension runs on, and communicating or checking.

        // Simpler Workaround: Just open the mock page first.
        // Then execute a script in the mock page that sends a message to the extension.
        // The extension responds with its ID (we can add a handler for this).

        // 1. Open mock page to wake up extension and get ID
        const mockPagePath = 'file://' + path.join(__dirname, 'mock_chatgpt.html');
        page = await browserContext.newPage();
        await page.goto(mockPagePath);

        // Wait for content script to be active and inject ID
        let extensionId;
        try {
            await page.waitForFunction(() => document.body.hasAttribute('data-extension-id'), null, { timeout: 5000 });
            extensionId = await page.getAttribute('body', 'data-extension-id');
        } catch (e) {
            console.log("Content script injection failed or timed out.");
        }

        // Fallback: Check service workers
        let backgroundPage = null;
        if (!extensionId) {
             console.log("Attempting fallback to find Service Worker...");
             backgroundPage = browserContext.serviceWorkers()[0];
             if (backgroundPage) {
                 extensionId = backgroundPage.url().split('/')[2];
             }
        }

        if (!extensionId) {
             // Just try to find ANY service worker again
             const workers = browserContext.serviceWorkers();
             if (workers.length > 0) {
                 backgroundPage = workers[0];
                 extensionId = backgroundPage.url().split('/')[2];
             }
        }

        if (!extensionId) {
             throw new Error("Cannot find Extension ID via content script OR service worker.");
        }

        console.log("Extension ID found:", extensionId);
        const optionsUrl = `chrome-extension://${extensionId}/src/options/options.html`;

        const optionsPage = await browserContext.newPage();
        await optionsPage.goto(optionsUrl);

        // 2. Set Master Password
        await expect(optionsPage.locator('#settings-section')).toBeVisible();
        await optionsPage.locator('#new-password').fill('secret123');
        await optionsPage.locator('#confirm-password').fill('secret123');
        await optionsPage.locator('#save-btn').click();
        await expect(optionsPage.locator('#save-msg')).toHaveText('Settings saved.');
        await optionsPage.close();

        // 3. Open Mock ChatGPT (Already opened in the previous block to wake up extension)
        // reuse 'page'

        // Verify Provider Loaded
        // We can check console logs or existence of some data attribute if we added one.
        // Let's check if the script injected styles.
        // Wait for content script execution
        await page.waitForLoadState('domcontentloaded');
        await new Promise(r => setTimeout(r, 500)); // allow init

        // 4. Lock a Chat
        // Right click on "Secret Project" (/c/chat-3-locked)
        const chatItem = page.locator('a[href="/c/chat-3-locked"]');
        await expect(chatItem).toBeVisible();

        // Trigger context menu
        await chatItem.click({ button: 'right' });

        // We cannot easily click the native context menu in Playwright.
        // BUT, our background script listens for the native click.
        // Since we can't simulate native context menu clicks in Playwright easily without CDPSession,
        // we might need a workaround for testing or use CDPSession.
        // OR: We expose a test-helper in the background script?
        // Let's use CDPSession to simulate clicking the context menu item if possible,
        // or just send the message directly from the page context (simulating the background script behavior).

        // Simpler: We can send a message to the runtime if we were in the extension context.
        // But we are in the web page context.

        // Let's try to simulate the message passing that happens when context menu is clicked.
        // The background script receives `chrome.contextMenus.onClicked`.
        // We can't simulate that easily from outside.

        // ALTERNATIVE: Use the BackgroundPage to simulate the event!
        // We have access to the service worker context via `backgroundPage` variable (which is a Worker, not Page).
        // Wait, `serviceWorkers()` returns Worker objects. We can evaluate code in them!

        // Simulate the context menu click in the background script
        // We first need to know the 'active' tab ID, which is `page`'s tab ID.
        const pages = browserContext.pages();
        const tabId = pages.indexOf(page); // This might not be accurate if pages are reordered

        // Actually, we can get tabId by evaluating in the page? No.
        // We can get all tabs in background and find the one with our URL.

        // Ensure we have a valid backgroundPage object
        if (!backgroundPage) {
            // Re-fetch if we lost it or never found it (but we found ID, so maybe we inferred it from content script)
            const workers = browserContext.serviceWorkers();
            if (workers.length > 0) backgroundPage = workers[0];
        }

        if (backgroundPage) {
            await backgroundPage.evaluate(async () => {
                const tabs = await chrome.tabs.query({ url: '*://*/*mock_chatgpt.html*' });
                if (tabs.length > 0) {
                    const tab = tabs[0];
                    // Manually trigger the listener logic
                    chrome.tabs.sendMessage(tab.id, { type: 'CONTEXT_MENU_CLICKED' });
                }
            });
        } else {
            console.log("Warning: No background page found to simulate context menu click. Test might fail.");
        }

        // 5. Verify Lock Icon
        // The content script should receive the message, see `lastRightClickedChatId`, send LOCK request, get response, update UI.
        await expect(chatItem.locator('.chat-locker-icon')).toBeVisible();

        // 6. Test Locking Behavior
        // Navigate to the locked URL
        await chatItem.click();

        // Verify Overlay Appears
        const overlay = page.locator('#chat-locker-overlay');
        await expect(overlay).toBeVisible();
        await expect(overlay).toContainText('Chat Locked');

        // 7. Test Unlock
        await page.locator('#locker-password').fill('wrongpass');
        await page.locator('#locker-unlock-btn').click();
        await expect(page.locator('#locker-error')).toContainText('Incorrect password');

        await page.locator('#locker-password').fill('secret123');
        await page.locator('#locker-unlock-btn').click();

        // Overlay should disappear
        await expect(overlay).toBeHidden();

        // 8. Test Relock on Refresh
        await page.reload();
        // Since URL is still the locked one, it should lock immediately.
        await expect(overlay).toBeVisible();
    });
});
