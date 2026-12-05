# Changelog

All notable changes to **Sela Ruang Admin** are documented in this file.

This project follows [Semantic Versioning](https://semver.org/) (`v0.x.y` during frontend prototype development prior to backend integration).

## [v0.3.0] - 2026-12-04

### Added
- **1-Click Focus Mode**: Visible `Focus` / `Exit focus` toggle in the thread header (`F` / `Ctrl+.`, `Esc` to exit) centering the active conversation and composer into a calm `820px` reading column.
- **Auto-adaptive Inspector (`≥1520px`)**: Automatically collapses the right Inspector below `1520px` (+43% wider chat timeline on standard desktop/laptops) and opens it on ultrawide screens, with `]` / `Ctrl+I` toggle and manual preference persistence.
- **New keyboard accelerators & visible Help**: Added `?` Help button in the left-rail footer, `Alt+M` to toggle `Message` / `Internal note`, and a `Media & files` (`Jump`) quick-action chip inside the `Ctrl+K` palette.
- **Topbar breadcrumb & live connection indicator**: Shows active module breadcrumb on secondary views and moves `3/3` connected account status into `Nusa Studio` + rail profile dot.

### Changed
- **Antigravity-inspired calm tonal palette (Dark & Light)**: Upgraded to a 4-step tonal surface ladder (`--canvas` → `--ui-chrome` → `--surface` → `--raised`) with whisper-soft translucent hairlines while keeping gentle WhatsApp sage warmth on sent bubbles and active selections.
- **Border & noise reduction**: Removed SVG doodle chat wallpaper, chat-row horizontal lines (replaced with rounded `8px` pill rows), rail double borders, all `side-tab` left-border rules (`0` repo-wide detector findings), and the redundant bottom `.desk-status` bar.
- **Grouped 11-module rail**: Kept all 11 modules immediately accessible in 3 visual clusters (`Desk`, `Ops`, `Studio` + `Settings`/`?`/`AR` footer).
- **Single-header tool pages**: Removed `.toolpane-top` double headers (moving `Split chat` and `Close` into `.pagehead`), centered `960px` `.stack` views (`Operations`, `Settings`), recessed Kanban lanes so cards lift cleanly with hover-revealed drag grips.
- **Flattened Inspector & unified tabs**: Removed nested `Overview` inside `Overview` in favor of collapsible `Chat history` `<details>`, moved destructive `Delete chat` into the thread `…` overflow menu, unified `.filtertabs`/`.inspect-tabs`/`.seg` pill styling, and normalized `h1` (`20px`) / `h2` (`15px`) / `h3` (`11px` uppercase) hierarchy.
- **Calm `Demo` badge**: Replaced the misleading live-green dot with a subtle amber `Demo` pill.

### Fixed
- Eliminated duplicate status/owner subtitle above `.threadchips` on desktop and hid `.threadchips` in Focus mode.
- Fixed `Automations → Smart groups` heading size inversion (`21px` → `15px`).
- Resolved all remaining EN/ID account-name and modal copy leaks (`CS Utama`, `Gudang`, `Penjualan`, `You:` preview, Poll options, `Reply as` notes, Delete chat confirmation, `Chat archived`).
- Enforced `≥44px` mobile touch targets (`390×844`) across both Inbox (`.filtertabs`) and Active Thread (`0` sub-44px controls).

## [v0.2.0] - 2026-12-03

### Added
- **Functional `Reply as` sender switching**: Switch outgoing WhatsApp account per conversation across online accounts and stamp alternate-sender replies with a `via <Account>` badge.
- **Interactive Polls & Shared Contacts**: Votable poll options with live vote counts/bars, actionable Shared Contact cards (`Copy number`, `Open chat`), and inline image preview cards.
- **Live `/` slash-command autocomplete**: Keyboard-navigable quick-reply popover (`ArrowUp`/`ArrowDown`/`Enter`/`Tab`/`Escape`) inside the composer, including mid-sentence triggers.
- **Clipboard paste & drag-and-drop attachments**: Paste images or drag-and-drop files directly onto the composer with thumbnail preview.
- **Bulk Inbox triage with Undo**: Multi-select toolbar in Inbox for bulk `Mark read`, `Assign`, `Status`, and `Archive` (all reversible via Undo toast).
- **Order tracking verification & unlinking**: OCR verification in `Operations → Media` saves verified tracking (`courier`, `number`, `verified`) onto the active thread's order pill and Order modal, plus an `Unlink order` action.
- **Complete Delete + Undo CRUD**: Added Delete with Undo for chats, message groups, smart groups, quality reviews, lists, list members, and scheduled messages.
- **Workspace & account switcher popover**: Dedicated menu on `Nusa Studio ▾`, live unread count badge on Notifications, and `?` shortcut to open the keyboard shortcut guide.
- **Local demo transparency**: Badged backend-dependent surfaces (`Assistant`, `MCP tools`, `OCR/Voice`) as `Local demo`.

### Changed
- **Navigation & heading hierarchy**: Kept all 11 left-rail pages with wider `72px` rail and `11px` labels; normalized heading hierarchy (`h1 → h2 → h3`) across all views; routed `Jump` (`Alt+J`) directly to the visual media library; grouped Command Palette results deterministically.
- **Conversation safety & visual separation**: Added colored Account pill and 1-click Order pill in the thread header; distinct green (`Message`) vs. amber (`Internal note`) composer styling; streamlined Inspector into 4 non-overlapping tabs (`Overview`, `Work`, `Media`, `Assistant`).
- **Destructive action safeguards**: Upgraded `Delete for everyone` to a red `trash-2` warning with 2-step confirmation; added Undo to `Archive chat` and `Delete for me`.
- **Accessibility & contrast**: Fixed outgoing bubble metadata contrast (`--outgoing-meta`), notification badge contrast (`#b91c38`, 6.2:1), and top-layer-safe inline `<dialog>` validation errors (`modalError`).
- **Mobile usability (`≤640px`)**: Fixed thread header name wrapping, restored bubble right padding so touch menus never overlap message text, hid bottom nav inside active threads, and enforced `≥44px` touch targets.
- **Bilingual EN/ID polish**: Cleaned up remaining English/Indonesian translation leaks and rebuilt `sela-standalone.html`.

### Fixed
- Cleared `#media/` URL hash when closing the media lightbox via native `Escape` so reloads do not reopen the modal.
- Guarded forms and operational views against empty-workspace (`0` chats) crashes.
- Fixed chronological chat sorting and Reports activity timestamp ordering.
- Replaced duplicate customer photo on Head Admin rail avatar with `AR` initials.
- Preserved user preferences (`theme`, `accent`, `language`, `enterSend`) when resetting demo data.

## [v0.1.0] - 2026-12-03

### Added
- Initial `sela-ruang-admin` frontend workspace prototype and standalone bundle (`sela-standalone.html`).
