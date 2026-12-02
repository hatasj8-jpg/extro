import sys
import os
import time
from playwright.sync_api import sync_playwright

def run_test():
    html_path = os.path.abspath("d:/webapp clinte/index.html")
    url = f"file:///{html_path.replace('\\', '/')}"
    
    artifact_dir = "C:/Users/Sanreet Suman/.gemini/antigravity/brain/9ef70922-0eda-4b7e-b3af-b7fe42f3c38c"
    os.makedirs(artifact_dir, exist_ok=True)
    
    screenshot1_path = os.path.join(artifact_dir, "recharge_modal_test.png")
    screenshot2_path = os.path.join(artifact_dir, "silkpay_cashier_modal_test.png")

    print("Starting Playwright Chromium...", flush=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 412, "height": 915})

        # Handle dialogs automatically
        page.on("dialog", lambda dialog: (print(f"Dialog text: {dialog.message}", flush=True), dialog.accept()))

        # Set localStorage user in page before load
        page.add_init_script("""
            localStorage.setItem('extro_current_user', '9876543210');
            localStorage.setItem('extro_users', JSON.stringify({
                '9876543210': {
                    phone: '9876543210',
                    password: '123',
                    uid: '123456',
                    balance: 1000,
                    todayIncome: 0,
                    totalIncome: 0,
                    totalRecharged: 1000
                }
            }));
        """)

        print(f"Navigating to: {url}", flush=True)
        page.goto(url)
        page.wait_for_timeout(1500)

        # Open Recharge Modal
        print("Opening Recharge Modal...", flush=True)
        page.evaluate("openModal('modal-recharge')")
        page.wait_for_timeout(1000)

        # Take screenshot 1: Recharge modal
        page.screenshot(path=screenshot1_path)
        print(f"Saved Screenshot 1: {screenshot1_path}", flush=True)

        # Fill amount ₹700 and submit via click
        print("Submitting recharge form for ₹700...", flush=True)
        page.fill("#recharge-amount-input", "700")
        page.click("#modal-recharge button[type='submit']")
        page.wait_for_timeout(3000)

        # Take screenshot 2: Cashier modal
        page.screenshot(path=screenshot2_path)
        print(f"Saved Screenshot 2: {screenshot2_path}", flush=True)

        browser.close()
        print("Test completed successfully!", flush=True)

if __name__ == "__main__":
    run_test()
