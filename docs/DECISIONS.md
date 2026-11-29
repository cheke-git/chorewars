# Chore Troopers — Decision & Risk Log

Lightweight record of product and technical decisions—especially where human product intuition intentionally overrides an evidenced technical concern—so we always remember **why** a call was made, **what risk** we accepted, and **how we'll mitigate it**.

## Decisions

### 2026-11-29 — Rebrand from "Chore Wars" to "Chore Troopers" (`choretroopers.com`)
- **Decision:** Rebrand the product, domain (`choretroopers.com`), and mobile bundle IDs (`com.choretroopers.app`) to **Chore Troopers** prior to Play Store submission and outbound email setup.
- **Why (Rationale):** `chorewars.com` (2007 D&D chore RPG), `chorewars.app`, `chorewars.space`, and existing Play Store / App Store apps already occupy the "Chore Wars" name. **Chore Troopers** is completely wide open, fits the Fort / Commander in Chief / Troopers / Crossed-Brooms Shield identity, and is warmer for families and kids.
- **Identified Risks:** Local folder name (`c:\dev\chorewars`) and `cw-logo-splash.png` remain temporarily legacy-named until art/repo rename.
- **Mitigations / Revisit Trigger:** Storage keys migrated cleanly to `ct_*` alongside a fresh DB reset before external testers join; replace `cw-logo-splash.png` with the new **Chore Troopers** wordmark once delivered by the art department.

## Template

### YYYY-MM-DD — Short Decision Title
- **Decision:** What we decided to do.
- **Why (Rationale):** The human/product/UX reasoning behind the choice.
- **Identified Risks:** Concrete technical, UX, or business risks raised during discussion.
- **Mitigations / Revisit Trigger:** Safeguards in place today and when we'll re-evaluate.
