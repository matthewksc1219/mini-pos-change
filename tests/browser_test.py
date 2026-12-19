"""Playwright browser test + screenshots (mobile/tablet/desktop + change result).
Usage: python3 tests/browser_test.py
"""
import pathlib, sys
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / "index.html").as_uri()
SHOTS = ROOT / "docs" / "screenshots"
SHOTS.mkdir(parents=True, exist_ok=True)
results = []

def check(name, cond):
    results.append((name, bool(cond)))
    print(("PASS " if cond else "FAIL ") + name)

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    # --- functional flow on desktop ---
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(URL)
    page.wait_for_timeout(400)
    check("title", "收銀" in page.title())
    check("sample products rendered", page.locator(".prod").count() >= 9)
    check("low stock hint visible (礦泉水)", "低存" in page.locator("#lowStockBox").inner_text())
    # add 凍檸茶 x2 + 蛋撻 x1 = 44
    page.locator(".prod", has_text="凍檸茶").first.click()
    page.locator(".prod", has_text="凍檸茶").first.click()
    page.locator(".prod", has_text="蛋撻").first.click()
    check("basket total HK$44", "HK$44.00" in page.locator("#totalsBox").inner_text())
    # discount 10% -> 39.60 ; service on -> 43.56
    page.fill("#discountPct", "10")
    page.wait_for_timeout(150)
    check("discount total 39.60", "HK$39.60" in page.locator("#totalsBox").inner_text())
    page.check("#serviceOn")
    page.wait_for_timeout(150)
    check("service total 43.56", "HK$43.56" in page.locator("#totalsBox").inner_text())
    page.uncheck("#serviceOn"); page.fill("#discountPct", "0")
    page.wait_for_timeout(150)
    # pay with HK$100 note button -> change 56 = 50 + 5 + 1
    page.locator("#noteBtns button", has_text="HK$100").first.click()
    page.wait_for_timeout(150)
    change_text = page.locator("#changeBox").inner_text()
    check("change HK$56", "HK$56.00" in change_text)
    check("change breakdown pieces", page.locator("#changeBox .note").count() == 3)
    check("change breakdown labels", "HK$50" in change_text and "HK$5" in change_text)
    page.screenshot(path=str(SHOTS / "desktop-change.png"))
    # insufficient cash
    page.fill("#paidInput", "20")
    page.wait_for_timeout(150)
    check("short warning", "唔夠錢" in page.locator("#changeBox").inner_text())
    page.fill("#paidInput", "100")
    page.wait_for_timeout(150)
    # checkout
    page.click("#checkoutBtn")
    page.wait_for_timeout(300)
    check("today count 1", "今日筆數" in page.locator("#todayKpis").inner_text())
    kpis = page.locator("#todayKpis").inner_text()
    check("today total 44", "HK$44.00" in kpis)
    check("today cash 44", kpis.count("HK$44.00") >= 2)
    check("basket cleared after checkout", "空" in page.locator("#basketBox").inner_text())
    # receipt dialog
    page.click("#receiptBtn"); page.wait_for_timeout(300)
    receipt = page.locator("#receiptText").inner_text()
    check("receipt items", "凍檸茶" in receipt)
    check("receipt not invoice disclaimer", "唔係正式發票" in receipt)
    page.click("#receiptCloseBtn")
    # undo sale restores settlement
    page.click("#undoSaleBtn"); page.wait_for_timeout(300)
    check("undo clears today total", "HK$0.00" in page.locator("#todayKpis").inner_text())
    # language switch x3
    for lang, needle in [("zh-Hans", "小商户收银找续"), ("en", "Small Shop Cashier"), ("zh-Hant", "小商戶收銀找續")]:
        page.select_option("#langSel", lang); page.wait_for_timeout(250)
        check(f"lang {lang}", needle in page.locator("h1").inner_text())
    # advanced mode + bulk import + PIN
    page.click("#modeAdv"); page.wait_for_timeout(300)
    check("advanced visible", page.locator("#advArea").is_visible())
    page.fill("#bulkText", "測試商品甲,12.5,測試,#123456,7\n壞行,xx")
    page.click("#bulkBtn"); page.wait_for_timeout(300)
    check("bulk imported product", "測試商品甲" in page.locator("#productTable").inner_text())
    page.evaluate("document.querySelectorAll('details').forEach(d=>d.open=true)")
    page.fill("#pinInput", "2468"); page.click("#pinSetBtn"); page.wait_for_timeout(200)
    page.click("#lockNowBtn"); page.wait_for_timeout(200)
    check("locked back to simple", not page.locator("#advArea").is_visible())
    page.once("dialog", lambda d: d.accept("2468"))
    page.click("#modeAdv"); page.wait_for_timeout(300)
    check("PIN unlock", page.locator("#advArea").is_visible())
    # elder mode hides ad
    page.check("#setElder"); page.wait_for_timeout(200)
    check("elder hides ad slot", not page.locator("#adSlot").is_visible())
    page.uncheck("#setElder")
    check("no page errors", not errors)
    if errors: print(errors)
    page.screenshot(path=str(SHOTS / "desktop.png"))
    page.close()

    # --- screenshots + overflow at 3 sizes (fresh state) ---
    for name, w, h in [("mobile", 390, 844), ("tablet", 834, 1112), ("desktop", 1440, 900)]:
        ctx = browser.new_context(viewport={"width": w, "height": h})
        p = ctx.new_page(); p.goto(URL); p.wait_for_timeout(400)
        p.locator(".prod").first.click(); p.wait_for_timeout(200)
        overflow = p.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth + 1")
        check(f"no horizontal overflow {name}", not overflow)
        p.screenshot(path=str(SHOTS / f"{name}.png"), full_page=(name != "desktop"))
        ctx.close()
    browser.close()

passed = sum(1 for _, ok in results if ok)
print(f"\n{passed}/{len(results)} browser checks passed")
sys.exit(0 if passed == len(results) else 1)
