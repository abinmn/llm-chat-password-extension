const { chromium } = require("playwright");
const path = require("path");

(async () => {
    const browser = await chromium.launch({ headless: true });
    // Load mock file directly
    const context = await browser.newContext();
    const page = await context.newPage();
    const mockFile = "file://" + path.join(process.cwd(), "src/tests/mock_chatgpt.html");
    await page.goto(mockFile);
    await page.screenshot({ path: "verification/mock_verification.png" });
    await browser.close();
})();
