# Small Shop Cashier (ShopTill HK) v1.0.0

A big-button cashier and change calculator for Hong Kong neighbourhood shops and market stalls: tap product buttons into the basket, tap the banknotes the customer handed over, and see the change in huge type with a full HKD denomination breakdown (every note and coin shown). Single `index.html`, works offline, data stays on the device.

> **Honest limits**: this is a calculation aid only. It **does not take payment, does not connect to Octopus / PayMe / FPS, and does not issue formal invoices**. It does not replace accounting software. E-payment methods are recorded only — collect with the official app. Receipts are shopping records.

## Features

**Cashier mode**: product grid (custom name, price, category, colour), basket quantity controls and totals, discount % / amount, optional 10% service charge, banknote buttons (HK$20/50/100/500/1000) or typed amount received, HKD change breakdown (1000/500/100/50/20/10 notes + 5/2/1/0.5/0.2/0.1 coins, piece by piece), short-payment warning, payment-method recording, hold/recall order, cancel last sale (stock restored), daily settlement (count, total, cash, change given, discounts, average), stock deduction with low-stock alerts, receipt print/copy (not a formal invoice), CSV export, JSON backup/import, read-aloud total and change.

**Advanced mode**: product library add/edit/delete, bulk import, last-7-days reports with top sellers and category sales, sales history search, PIN lock for Advanced settings (on-device guard against accidental changes, not security encryption).

**Languages, accessibility, privacy**: Traditional Chinese (default, Hong Kong wording) / Simplified Chinese / English, instant switch, remembered (145 strings per language); spacious layout, three font sizes, high contrast, reduced motion, Elder/SEN mode (extra-large text, ads hidden); aria-live announcements; data only in device localStorage, nothing uploaded, no customer personal data, one-tap erase; closable ad demo slot, no real ads connected.

## Use & test

Open `index.html` directly (offline, zero dependencies). Recommended: deploy as a Cloudflare Pages PWA and add to the phone home screen. Clearing browser data deletes records — back up JSON regularly.

```bash
node tests/run_tests.js        # 71 logic tests
python3 tests/browser_test.py  # 29 browser checks + 3-size screenshots
```

Name candidates (to be chosen; check trademark/domain/social before adoption): 街坊收银机 ShopTill HK (recommended) / 小店找续宝 ChangePal / 收银快手 QuickTill. MIT licence.
