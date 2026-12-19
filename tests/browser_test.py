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
    import glob, os
    exe = None
    try:
        browser = pw.chromium.launch()
    except Exception:
        cands = sorted(glob.glob(os.path.expanduser("~/.cache/ms-playwright/*/chrome-headless-shell-linux64/chrome-headless-shell")))
        exe = cands[-1] if cands else None
        browser = pw.chromium.launch(executable_path=exe)
    # --- functional flow on desktop ---
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(URL)
    page.wait_for_timeout(400)
    check("title", "一站式" in page.title())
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
    check("receipt not invoice disclaimer", "並非正式發票" in receipt)
    page.click("#receiptCloseBtn")
    # undo sale restores settlement
    page.click("#undoSaleBtn"); page.wait_for_timeout(300)
    check("undo clears today total", "HK$0.00" in page.locator("#todayKpis").inner_text())
    # language switch x3
    for lang, needle in [("zh-Hans", "街坊小店一站式"), ("en", "ShopTill HK One-Stop"), ("zh-Hant", "街坊小店一站式")]:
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

    # --- v2: members / inventory / shop / AI (advanced, PIN already unlocked) ---
    page.evaluate("document.querySelectorAll('details').forEach(d=>d.open=true)")
    page.fill("#mbName", "陳太"); page.fill("#mbPhone", "91234567")
    page.fill("#mbDiscount", "10"); page.fill("#mbPoints", "100")
    page.click("#mbSave"); page.wait_for_timeout(300)
    check("member created", "陳太" in page.locator("#membersBox").inner_text())
    page.evaluate("""() => { for (const id of ['invProduct','stProduct']) {
        const sel = document.getElementById(id);
        const opt = [...sel.options].find(o => o.text.includes('蛋撻'));
        if (opt) sel.value = opt.value; } }""")
    page.fill("#invQty", "12"); page.fill("#invSupplier", "餅家")
    page.click("#invReceiveBtn"); page.wait_for_timeout(300)
    check("stock receiving logged", "入貨" in page.locator("#stockMovesBox").inner_text())
    check("inventory value shown", "庫存價值" in page.locator("#invKpis").inner_text())
    page.fill("#stCounted", "20"); page.click("#stBtn"); page.wait_for_timeout(300)
    check("stocktake logged", "盤點調整" in page.locator("#stockMovesBox").inner_text())
    page.fill("#shopName", "街坊小店"); page.click("#shopSaveBtn"); page.wait_for_timeout(200)
    page.click("#aiSummaryBtn"); page.wait_for_timeout(200)
    check("ai summary consent gate", page.locator("#aiSummary").input_value() == "")
    page.check("#aiConsent"); page.click("#aiSummaryBtn"); page.wait_for_timeout(200)
    check("ai anonymised summary", "匿名" in page.locator("#aiSummary").input_value())
    check("ai summary no member name", "陳太" not in page.locator("#aiSummary").input_value())
    # --- v2: member discount + points + WhatsApp order flow (simple mode) ---
    page.click("#modeSimple"); page.wait_for_timeout(300)
    page.locator(".prod", has_text="凍檸茶").first.click(); page.wait_for_timeout(200)
    page.select_option("#memberSel", index=1); page.wait_for_timeout(200)
    check("member discount 10% total 16.20", "HK$16.20" in page.locator("#totalsBox").inner_text())
    page.fill("#pointsUse", "20"); page.wait_for_timeout(200)
    check("points redeem total 14.20", "HK$14.20" in page.locator("#totalsBox").inner_text())
    page.evaluate("document.getElementById('waDetails').open=true")
    page.fill("#waPhone", "91234567")
    page.click("#waGenBtn"); page.wait_for_timeout(200)
    check("wa message built", "凍檸茶" in page.locator("#waMsg").input_value())
    page.fill("#waPaste", "蛋撻 ×2\n神秘商品 ×1")
    page.click("#waParseBtn"); page.wait_for_timeout(300)
    check("wa order created pending", "待確認" in page.locator("#ordersBox").inner_text())
    check("wa parse unmatched honest", "神秘商品" in page.locator("#liveRegion").inner_text())
    page.fill("#pointsUse", "0"); page.fill("#paidInput", "20"); page.wait_for_timeout(150)
    page.click("#checkoutBtn"); page.wait_for_timeout(300)
    check("order confirmed after checkout", "已確認" in page.locator("#ordersBox").inner_text())
    page.click("#receiptBtn"); page.wait_for_timeout(300)
    receipt2 = page.locator("#receiptText").inner_text()
    check("receipt shop name", "街坊小店" in receipt2)
    check("receipt order number", "訂單編號" in receipt2 and "ST" in receipt2)
    check("receipt member + points", "陳太" in receipt2 and "積分" in receipt2)
    check("receipt WA share button", page.locator("#receiptWaBtn").is_visible())
    page.click("#receiptCloseBtn")
    # back to advanced: ad-free edition has no ad slot / paid toggle at all
    page.click("#modeAdv"); page.wait_for_timeout(300)
    page.evaluate("document.querySelectorAll('details').forEach(d=>d.open=true)")
    check("no ad slot element", page.locator("#adSlot").count() == 0)
    check("no paid ad-removal toggle", page.locator("#setAdFree").count() == 0)
    # elder/SEN mode still works (extra-large text)
    page.check("#setElder"); page.wait_for_timeout(200)
    check("elder mode extra-large text", page.evaluate("document.documentElement.dataset.font") == "xlarge")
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
