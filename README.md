# Chat Locker Extension

A Chrome Extension to password-protect your AI conversations (ChatGPT). Prevent casual snooping by locking specific chats behind a master password.

## Features

*   **Master Password Protection**: Secure your settings and locked chats with a password.
*   **Context Menu Integration**: Right-click on any chat in the sidebar to Lock/Unlock it.
*   **Visual Indicators**: Locked chats show a 🔒 icon.
*   **Inactivity Timeout**: Automatically re-locks sessions after a configurable period (default: 30 minutes) of inactivity.
*   **Modular Design**: Currently supports ChatGPT, with architecture ready for Claude and Gemini.

## Installation

1.  Clone or download this repository.
2.  Open Chrome and navigate to `chrome://extensions`.
3.  Enable **Developer mode** in the top right corner.
4.  Click **Load unpacked**.
5.  Select the directory containing this repository (the folder with `manifest.json`).

## Usage

1.  **Setup Master Password**:
    *   Click the extension icon in the toolbar (or find it in the puzzle piece menu).
    *   Set your Master Password. You can also configure the inactivity timeout here.
2.  **Locking a Chat**:
    *   Open ChatGPT.
    *   Right-click on a conversation in the sidebar.
    *   Select **Lock/Unlock Conversation**.
    *   A lock icon 🔒 will appear next to the chat title.
3.  **Accessing a Locked Chat**:
    *   Click on the locked chat.
    *   A secure overlay will block the content.
    *   Enter your Master Password to unlock.
    *   The chat will remain unlocked for the duration of your tab session or until the inactivity timeout is reached.

## Development

### Project Structure

*   `src/manifest.json`: Extension configuration.
*   `src/background/`: Service worker handling context menus and auth state.
*   `src/content/`: Scripts injected into the web page (UI, locking logic).
*   `src/options/`: Settings page implementation.
*   `src/lib/`: Shared logic and Provider modules (ChatGPT).
*   `src/styles/`: CSS for the lock overlay.

### Running Tests

This project uses [Playwright](https://playwright.dev/) for E2E testing.

1.  Install dependencies:
    ```bash
    npm install
    ```
2.  Run tests:
    ```bash
    npx playwright test
    ```
    *Note: Tests run against a local mock of ChatGPT (`src/tests/mock_chatgpt.html`).*
