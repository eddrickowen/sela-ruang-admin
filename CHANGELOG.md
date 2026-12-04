# Changelog

All notable changes to **Sela Ruang Admin** are documented in this file.

This project follows [Semantic Versioning](https://semver.org/) (`v0.x.y` during frontend prototype development prior to backend integration).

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
