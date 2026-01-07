// Simple hash function for MVP (SHA-256)
async function hashPassword(password) {
    const msgBuffer = new TextEncoder().encode(password);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

const authSection = document.getElementById('auth-section');
const settingsSection = document.getElementById('settings-section');
const authBtn = document.getElementById('auth-btn');
const saveBtn = document.getElementById('save-btn');
const authMsg = document.getElementById('auth-msg');
const saveMsg = document.getElementById('save-msg');

// Load initial state
chrome.storage.local.get(['masterPasswordHash', 'inactivityTimeout'], (result) => {
    if (result.masterPasswordHash) {
        // Password exists, show auth section
        authSection.classList.remove('hidden');
    } else {
        // No password, show settings directly
        settingsSection.classList.remove('hidden');
    }

    if (result.inactivityTimeout) {
        document.getElementById('inactivity-timeout').value = result.inactivityTimeout;
    }
});

// Authenticate to access settings
authBtn.addEventListener('click', async () => {
    const inputPwd = document.getElementById('auth-password').value;
    const stored = await chrome.storage.local.get(['masterPasswordHash']);
    const inputHash = await hashPassword(inputPwd);

    if (inputHash === stored.masterPasswordHash) {
        authSection.classList.add('hidden');
        settingsSection.classList.remove('hidden');
        authMsg.textContent = '';
    } else {
        authMsg.textContent = 'Incorrect password.';
    }
});

// Save settings
saveBtn.addEventListener('click', async () => {
    const newPwd = document.getElementById('new-password').value;
    const confirmPwd = document.getElementById('confirm-password').value;
    const timeout = parseInt(document.getElementById('inactivity-timeout').value, 10);

    const updates = {};

    if (newPwd) {
        if (newPwd !== confirmPwd) {
            saveMsg.className = 'error';
            saveMsg.textContent = 'Passwords do not match.';
            return;
        }
        updates.masterPasswordHash = await hashPassword(newPwd);
    }

    if (!timeout || timeout < 1) {
        saveMsg.className = 'error';
        saveMsg.textContent = 'Invalid timeout value.';
        return;
    }
    updates.inactivityTimeout = timeout;

    chrome.storage.local.set(updates, () => {
        saveMsg.className = 'success';
        saveMsg.textContent = 'Settings saved.';
        // Clear password fields
        document.getElementById('new-password').value = '';
        document.getElementById('confirm-password').value = '';
    });
});
