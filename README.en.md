# 街坊小店一站式 ShopTill HK v2.0.2

An all-in-one tool for Hong Kong neighbourhood shops and market stalls: big-button cashier with HKD change breakdown, inventory receiving/stocktake, member points, WhatsApp ordering, and e-receipts. Single `index.html`, works offline, data stays on the device.

> **Honest limits**: this is an aid only. **It does not take payment, does not connect to Octopus / PayMe / FPS, and does not issue formal invoices**; it does not replace accounting software. E-payment is recorded only — collect with the official app. Receipts state "This is a shopping record, not a formal invoice." WhatsApp messages are sent by you via a wa.me link; nothing is sent automatically and no account passwords are collected.

## Name

**街坊小店一站式 ShopTill HK** (adopted by Kenny on 2026-12-19; trademark/domain/social checks still required before public promotion). Repository stays `mini-pos-change` (private pilot). Icon: deep-green tile, cream till, orange $ coin (`assets/`, multiple PNG sizes). Pilot pack: see `試點包/` (invitation templates, quick-start card, 7-day tasks, feedback questions, tracking sheet, success criteria, privacy one-pager, distribution checklist); pilot is not public and charges nothing.

## Features

**Cashier mode (big buttons, three steps)**: product grid, basket, discounts/service charge, member tier discount + points redemption at checkout, banknote buttons, HKD change breakdown, Cantonese read-aloud, hold/recall, daily settlement, e-receipt (print / copy / WhatsApp share, with order number, points and not-an-invoice notice), WhatsApp ordering (build message from basket, paste customer order to parse into basket, order status, pickup time).

**Advanced mode**: product library (typed SKU/barcode — no fake scanning, cost price, supplier, bulk import), inventory (receiving, stocktake with audit log, low-stock list, stock value at cost/retail, block-or-warn on out-of-stock, CSV import/export), members (register, tier discounts, points earn/redeem, purchase history, CSV export with personal-data warning), shop/receipt settings, points rules, reports, history search, PIN lock, optional AI sales-insight guide (core features use no AI; up to 5 bring-your-own keys, local Ollama/LM Studio first for privacy, then cloud free tiers, paid optional; anonymised summary only, pasted by you with per-use consent).

**Languages, accessibility, privacy**: Traditional Chinese (default, HK wording) / Simplified / English, 260 strings each including receipts and WhatsApp templates; spacious layout, three font sizes, high contrast, reduced motion, Elder/SEN mode, aria-live; data in on-device localStorage only, member personal data requires customer consent; JSON backup is backward-compatible with v1 and exports strip keys/PIN; encrypted backup available (AES-GCM, passphrase never stored, auto-detected on import, wrong passphrase leaves data unchanged); CSV exports guard against formula injection; **Ad-free edition, free and open to everyone**: no ads sold, no ad slots, no tracking; all features unlocked, no paywall.

## Use & tests

Open `index.html` directly (offline, zero dependencies). See `用戶手冊.md`, `私隱說明.md`, `產品比較.md`.

```bash
node tests/run_tests.js            # 148 checks
python3 tests/browser_test.py      # 48 browser checks + 3-size screenshots
python3 scripts/automate.py        # one-click pipeline
```

## Licence

MIT. Sample products and prices are examples only.
