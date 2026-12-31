# Changelog

All notable changes to **Sela Ruang Admin** are documented in this file.

This project follows [Semantic Versioning](https://semver.org/) (`v0.x.y` during frontend prototype development and early team testing).

## [Unreleased]

## [v0.9.5] — Pilot deployment candidate

- Build and verify a reproducible runtime bundle from a pinned Git revision.
- Pin the complete Linux Python dependency set and verify distribution hashes on install.
- Select a verified release by switching a symlink. Keep the workspace database separate from application releases.
- Check for an initialized database before the staging service starts.

## [v0.9.4] — Pilot rehearsal

- Exercise a disposable sample workspace through authenticated HTTP and record concurrent-request timings and recovery checks.
- Add a five-day [pilot runbook](./team/PILOT.md) with handover, safety, speed and recovery measures.
- Keep composed text and the selected file when another employee is granted access. Ask the writer to confirm the new audience and check it again when saving.

## [v0.9.3] — Evidence library and task reminders

- Browse shared messages, images and PDFs across the accounts an employee can access.
- Save personal cross-chat collections and set automatic text or file-type matching for a chosen account.
- Show protected image previews and return from an original chat to the filtered evidence list.
- Notify an assignee inside Sela when an open task reaches its deadline.

## [v0.9.2] — Daily inbox and handover

- Persist unread positions, favorites, pins and archived chats for each employee.
- Save private reply drafts across devices with conflict review and retry after connection loss.
- Add personal updates for assignments, replies and handover decisions, plus incoming, sent and history queues.
- Preserve personal inbox state and draft data in verified backups.

## [v0.9.1] — Employee administration and private staging

- Add administrator-only employee invitations, passphrase resets, session revocation, offboarding and access activity.
- Keep employee administration independent of chat, search, task and attachment permissions.
- Add private HTTPS staging, a switch for new uploads and an hourly verified snapshot timer.
- Invalidate one-time codes in backups and verify attachment envelopes alongside linked work.

## [v0.9.0] — Shared task queue and recovery review

- Document the [path to a company pilot](./PRODUCT_PLAN.md), feature gaps and release checks.
- Search personal or team tasks by title, employee, contact, account or linked message and filename. Filter by due date in Jakarta time and open the original conversation.
- Edit deadlines, assignments and titles with conflict checks. Keep links to the original evidence and preserve filters when returning from a task.
- Add a read-only readiness check and a [backup and recovery procedure](./team/RECOVERY.md) that drops active sessions from copies and verifies linked work.
- Exercise employee access, simultaneous edits, recovery, touch navigation and zoom in automated tests.

## [v0.8.0] — Personal WhatsApp import pilot

- Preview timestamped text locally, filter by sender and choose messages to share. [See the workflow](./team/IMPORT.md).
- Add named group conversations, optional work files and linked message groups. Keep group replies manual.
- Check the audience on submission and reuse duplicate imports within each conversation.
- Include a sample-only offline walkthrough and tests for migration, privacy, two employees and browser zoom.

## [v0.7.0] — Team workspace review

- Add an independent sign-in service, shared SQLite storage and account permissions in [team/](team/README.md).
- Share selected messages and files. Search work, create linked tasks and hand over open responsibilities.
- Keep control of personal WhatsApp accounts with their owners. Record manual outcomes separately from message drafts.
- Test simultaneous employee activity, permission changes, task conflicts, link access and responsive layouts.

## [v0.6.4] — Sender and task clarity

- Require an explicit replacement for an unavailable scheduled sender. Keep the badge and action in sync.
- Preserve account names, handover text and scheduled replies in the language entered.
- Preserve unread counts during evidence review. Open a visible composer for replies, with a return path.
- Choose a primary chat for saved messages from several accounts. Offer a filtered selection.
- Surface matching message groups, separate completed tasks and improve compact controls.

## [v0.6.3] — Deep dark theme

- Add a charcoal and green palette in Settings → Appearance.
- Keep the current accent preference available when switching to another theme.

## [v0.6.2] — Linked work and clear ownership

- Check access to the chat’s number when claiming, assigning or transferring a conversation.
- Keep the alternate sender visible on Send. Separate the next-task and follow-up icons.
- Find Message groups in Jump to and search for tasks by their group or supporting evidence.
- Link evidence from several chats while retaining a primary conversation and a separate link to the group.
- Keep task details beside evidence on desktop and provide Back to task at narrow widths.
- Show Incoming, Sent and Completed handovers with task names, next steps and scheduled replies.
- Preserve the alert scope during the session. Mark individual alerts as read and open paused replies directly.

## [v0.6.1] — Team handovers and linked work

- Keep each simulated operator’s reply draft, note draft, pending attachment, quote, sender and notification history separate.
- Check access to the original account before requesting or accepting a handover. Review scheduled replies individually before transfer.
- Hide a message only for the current operator. Keep unavailable references visible in tasks and saved lists.
- Pause the composer when viewing another conversation’s task. Show an unavailable state when a chat or file link cannot resolve.
- Find message groups in Jump to, preview linked photos, search recent messages and filter the task list by Mine, Today or Overdue.
- Keep the chosen conversation visible on compact screens and wrap long Operations labels.
- Start with a separate browser-local workspace. No live messaging or authenticated multi-user access.

## [v0.6.0] — Responsive workspace and draft recovery

- Restore interrupted task, handover and schedule drafts for the current operator within the session. Cancel discards a draft.
- Keep the account, reply controls and task actions accessible when the sidebar expands or the browser zoom changes.
- Offer Open chat with a return button where the page and conversation cannot fit side by side.
- Keep long-form actions in view, restore dropdown arrows and simplify the conversation menu.
- Separate demo storage from earlier previews.

## [v0.5.9] — Inbox navigation

- Opens direct chat links when the selected conversation is hidden on mobile or behind another page.
- Keeps the link in sync when entering and leaving archived chats, including an empty archive.
- Restores the inbox list when switching work queues from focused chat mode.
- Uses separate local demo storage for this preview.

## [v0.5.8] — Task details and inbox controls

- Aligns the sidebar headers, adds labels to conversation tabs and keeps task actions together below the scrolling details.
- Shows the linked conversation and its WhatsApp account in one clickable row. The deadline and assignee also appear in the task preview.
- Adapts category spacing and queue counts to the inbox width. Saved lists open from a single chevron.
- Keeps sender names and styling consistent when switching accounts.
- Uses separate browser storage for this preview.

## [v0.5.7] — Shared right sidebar

- Task creation and editing, scheduling, handovers, saving to a list and grouping messages share the right column with task details and conversation tools.
- Forms keep their actions visible while scrolling. On phones, the active panel fills the workspace.
- Group and list editors preview the selected messages and update as you change your selection.
- Uses separate local demo data and attachment storage for this preview.

## [v0.5.3] — Creation forms

- Restores the original chat-row chevron and keeps it hidden until hover or keyboard focus on desktop.
- Opens new chat, contact and group forms in the inbox column. On narrow screens the form uses the available width.
- Keeps separate demo data for this preview.

## [v0.5.2] — Inbox and notification review

- Gives the desktop sidebar consistent spacing across viewport sizes and keeps the manual collapse preference.
- Adds inbox category counts, an archive row with unread chat count, and one saved-list filter. Chat row actions appear on hover, focus and touch.
- Shows the name, deadline and owner of the next open task in the thread. Notifications group overdue tasks, paused messages, handovers and upcoming tasks.
- Restores breathing room around messages and aligns controls by purpose. This preview has its own demo data.

## [v0.5.1] — Interface review

- Updated the type scale, theme colors, keyboard focus indicators and navigation labels. The inbox shows the account, owner and next action together.
- Moved sender, owner, status, emoji and quick replies to menus beside their controls. Tasks and related forms open from the side on desktop.
- Made more space for messages on phones and kept the latest message visible through layout changes.
- This preview stores its demo data and attachments separately from earlier versions. It does not connect to a live WhatsApp account.

## [v0.5.0] — Review build

This build is for review on `review/v0.5.0`. The workspace still uses local data format 3. No reset is required.

### Added
- Team inbox queues for ownership, unanswered conversations, waiting customers, follow-ups, overdue tasks, handovers and resolved work. Reading a message or adding a note preserves the reply requirement.
- Daily timelines in Lists combine messages, image previews, attachments and tasks from multiple demo accounts. Save individual messages or select source chats and apply text, filename and media filters. Open the source message or create a linked follow-up from the timeline.
- Search tasks by assignee, account, chat, order, deadline, linked message or filename. Mobile task cards show both the owner and deadline.
- Conversation controls for claiming, following up, resolving and reopening work. New simulated inbound messages reopen conversations that were waiting or resolved.
- A short [review guide](README.md) with sample workflows and the remaining steps for a live pilot.

### Changed
- Handover acceptance is limited to the intended active recipient while the original owner still holds the chat. Only that owner’s open tasks transfer. A pending request can be cancelled before removing a member.
- Outgoing demo messages show the operator. Scheduled sends retain the scheduling operator in the message and activity history.
- Account setup identifies simulated connections and no longer asks for tokens or displays a mock code for scanning. Clearing all conversations now warns that user-created data is included.
- Deleting a conversation removes saved message references, incident links and assistant history. Undo restores them.

### Fixed
- Internal notes and customer replies now keep separate drafts. Existing drafts saved in internal note mode stay private when using Reply.
- Viewers can post internal notes and inspect tasks. Forwarding, sharing and task changes require an authorized operator.
- Backup imports validate version 3 records and attachments before replacing local data. Failed imports preserve the previous workspace.
- On browsers with Web Locks, one tab edits the workspace at a time. Other tabs wait and load the latest data when the editor closes. Older browsers check for a changed snapshot before saving.
- Scheduled messages recheck the scheduling member’s access. Older jobs without an operator and jobs migrated to another sender pause for review.
- Storage errors stay visible until a successful save. Retry after freeing browser storage.

### Tests
- Run `python3 build-standalone.py` and then `python3 tests/test_workspace.py` with Python Playwright and Chromium installed. The suite runs against both the source and standalone pages using a temporary local server and isolated browser contexts.

## [v0.4.4] - 2026-12-07

### Fixed
- **Head Admin protection (`ui-components.js`, `views.js`, `actions.js`)**: Added `isHeadAdmin()`, `isViewer()`, and `canEditMember()` governance helpers. Supervisors can no longer remove Head Admins, demote/modify another Head Admin's role or account access, or elevate themselves/others to `head_admin` (both UI controls and `removeStaff` / `[data-role-member]` handlers enforce this).
- **Viewer read-only enforcement (`views.js`, `actions.js`, `forms.js`, `chat-features.js`, `product-settings.js`, `operations.js`, `workflow.js`)**: Viewer role can continue read-only monitoring, posting internal notes (`Catatan`), and exporting workspace JSON backups, while blocking workspace profile edits, WhatsApp feature toggles (`featureSettings` / `setFeature`), automation rules & MCP tool toggles, smart-group creation, autofill snippet edits, account authorization/edit/delete, workspace import/reset/clear, chat deletion, and CSV contact imports.
- **Rename & CSV assignment synchronization (`forms.js`, `operations.js`)**: Renaming the Head Admin in `#profile-form` now cascades across `chat.owner`, `chat.notes[].who`, `task.owner`, `handover.from`/`to`, and `ops.cases[].owner`; CSV import (`csvApply`) now immediately synchronizes newly introduced owners into `D.team` via `ensureGovernance()`.
- **Task group-link cleanup & Undo (`conversation.js`, `workflow.js`)**: Deleting a manual or smart message group (`deleteSet`, `deleteSmart`) now clears orphaned `task.setId` references and restores them if Undo (`runUndo`) is triggered.

## [v0.4.3] - 2026-12-05

### Fixed
- **Inspector resizer regression after switching chats**: `paintConversation()` in `chat-flow.js` now invokes `attachPaneResizers()` so the `.inspector > .ui-resizer` drag handle stays attached and draggable after switching threads without forcing a full `render()`.
- **Dead-zone & modal DOM retention**: `closeModal()` (`dialogs.js`) and `closePalette()` (`commands.js`) now clear `#modal` HTML (`modal.innerHTML = ''`), clear pending palette timers, and release cached search arrays upon closing.

### Performance
- **Command Palette virtual cap & debouncing (`commands.js`)**: Pre-indexes localized/lowercase haystacks once per modal session, caps rendered DOM results at `PALETTE_MAX_RESULTS = 60` with a `.pal-more` narrowing notice, and debounces `#cmd-query` at `90ms` with instant flush on `Enter`. On a 152-chat / 5,250-message dataset, `"invoice"` search dropped from `12,858.4 ms` (`5,040` rows / `226,027` CDP nodes) to `247.4 ms` (`60` rows / `3,257` post-GC CDP nodes, **52x faster**).
- **Direct grid-track pane resizing (`ui-components.js`, `ui-components.css`)**: Caches `paneBounds()` on `pointerdown`, throttles pointer moves to `requestAnimationFrame`, and updates `.panes` inline `gridTemplateColumns` (or mobile drawer width) directly during drag instead of mutating inherited `--pane-*` custom properties. Reduced 40-step resizer style recalculation from `987.81 ms` to `35.2 ms` (**28x faster**); replaced `transition: all` on `.team-acc-pill` with explicit color transitions and removed `body.is-resizing-pane *` wildcard overrides.
- **Zero-thrash composer autosizing (`chat-flow.js`, `actions.js`)**: Tracks length and height via JS expandos (`_prevLen`, `_heightPx` aligned with CSS `min-height: 44px`), skips `height = '0px'` collapse and scroll-restore reads during single-line growth, and guards `closeSlashMenu()` when `#slash-popup` is already closed. Typing 40 single-line characters dropped from `125` layouts / `169` style recalcs to `44` layouts / `54` recalcs.
- **Inbox pagination, search debouncing & hidden-pane skipping (`workspace.js`, `actions.js`, `core.js`, `jump.js`)**: Added progressive `chatListLimit = 60` batching with a `.list-more-btn` loader, debounced `#search-list`, `#contact-search`, and `#jump-search` at `100ms`, added early short-circuit `chatMatchesQuery()`, deduplicated `filtered()`/`filteredJumps()` passes per render, and skipped mounting hidden `.chatlist`/`.thread`/`.inspector` DOM on maximized tool views. Inbox 7-char search at 152 chats dropped from `912.7 ms` to `248.9 ms` (**3.7x faster**).
- **Localization & media fast paths (`english.js`, `data.js`, `core.js`, `conversation.js`, `chat-features.js`)**: Added cached `labelCache` (bounded to 2,500 entries, reset on language change), numeric/punctuation fast-skip, `LOCALIZE_SKIP` subtree pruning, hoisted `Intl.DateTimeFormat` formatters (`CLOCK_FMT`, `DATE_FMT`, `DAY_FMT`), and `loading="lazy" decoding="async"` on avatar/chat images (`localizeNodes` during Inbox search dropped from `14,362` to `27`).

### Memory & State Hygiene
- **Orphan media & storage pruning (`workflow.js`, `actions.js`)**: Added `cleanupUnusedMedia()` to revoke unreferenced `blob:` URLs from `mediaUrls` and delete orphaned records from IndexedDB on reset, clear, import, and post-undo chat deletion.
- **Bounded history & dead CSS removal (`core.js`, `workspace.js`, `delivery.js`, `whatsapp-theme.css`, `conversation.css`)**: Capped per-chat `log` at 60 entries, `D.aiHistory` at 30 turns per chat, and delivered `'sent'` outbox records at 20 per chat; removed dead top-header selectors (`.worktop`, `.desk-status`, `.tenant`, `.command-open`, `.rail-help`).

## [v0.4.2] - 2026-12-05

### Changed
- **Focus Shell Without Top Header (`workspace.js`, `commands.js`, `conversation.css`, `ui-components.css`)**: Removed the `.worktop` top header bar across desktop and mobile for a clean, distraction-free full-height layout where the far-left rail, Inbox chat list, Conversation Thread, and Right Inspector sit flush at the top edge with a continuous `56px` horizon across `.threadhead` and `.inspect-tabs`.
- **All Header Features Relocated & Preserved 100%**:
  - **Global Search / Command Palette (`Ctrl K` / `⌘ K`)**: Pinned to the top of the left rail (`.railtop > .rail-search`) — shows the shortcut badge when the rail is expanded, plus floating tooltip when collapsed — and added directly to Mobile `More → Search & commands`.
  - **Work Notifications (unread badge & reminder center)**: Pinned to the bottom utility cluster of the left rail (`.railtail > .rail-notices`) and added as a dedicated `Alerts` tab in Mobile bottom navigation (upgraded from 4 to 5 tabs with a live badge).
  - **Workspace & Profile Menu (`.rail-profile`)**: Bound directly to `workspaceMenu` opening cleanly to the right of the left rail with the Sela brand mark, Workspace name + connected line count, `Demo` indicator, **Acting as (role preview)** switcher, **WhatsApp accounts** filter, and expanded **Quick settings** (`Manage accounts & access`, `Team & permissions`, `WhatsApp features`, `Dark / Light mode`, `Language switcher`, `Export JSON backup`, `Browser fullscreen`, and `Keyboard shortcuts · ?`), also accessible on mobile via `More → Workspace & access`.

## [v0.4.1] - 2026-12-05

### Added
- **Reusable Drag-Resizable Workspace Sidebars & Split Panes (`ui-components.js` + `ui-components.css`)**: Added a unified vertical edge-resizer controller (`.ui-resizer`) with invisible-until-hovered emerald seam highlight and grip pill across every workspace sidebar section — intentionally keeping the far-left navigation rail (`.rail`) fixed/toggleable:
  - **Inbox chat list** (`.chatlist`, right edge, `220px–480px`)
  - **Right Conversation Inspector** (`.inspector`, left edge, `260px–540px` — works across `Assistant`, `Details`, `Media`, `Work`, `Search messages`, and tablet/tool overlay drawer mode)
  - **Split-chat Toolpane** (`.toolpane`, left edge, `360px–960px` when `Split chat` is active)
  - **Saved Lists column** (`.collection-tabs`, right edge, `160px–380px` on the `Lists` page)
- **Persistence, Safe Viewport Clamping & Reset**: Saved widths persist in `D.prefs.paneWidths`, dynamically clamp on drag and browser window resize so the center chat thread stays readable (`≥ 320px`) with zero horizontal overflow, support **double-click** to reset to default width, and include keyboard accessibility (`ArrowLeft` / `ArrowRight` in `16px` steps, `Home` / `Enter` to reset, `role="separator"`).
- **Container-Responsive Thread Header & Adaptive Media Grid**: Added CSS container queries (`@container thread`) so widening sidebars or split panes smoothly collapses thread header pills/labels without squishing or overlapping the contact name, and upgraded `.shelf-media-grid` to `auto-fill` so Inspector `Media` thumbnails expand naturally from 2 to 3 columns as the Inspector widens.

## [v0.4.0] - 2026-12-05

### Added
- **Canonical Reusable UI Component Library (`ui-components.js` + `ui-components.css`)**: Extracted shared `UI.pickerRow`, `UI.pickerList`, `UI.confirmDialog`, `UI.callout`, `UI.kvList`, `UI.searchBox`, `UI.accountIconBox`, `UI.accountBadge`, `UI.emptyBox`, `UI.sectionHead`, `UI.dialogFooter`, and unified account lifecycle modals (`UI.accountFormModal`, `UI.connectAccountModal`, `UI.deleteAccountModal`) so modals, pickers, confirmations, and account rows never duplicate divergent markup or styles.
- **End-to-End WhatsApp Account Onboarding & Authorization (`Settings → Accounts`)**: Unified Add/Edit Account modal with phone number, account type, accent color, connection method (`WhatsApp Web QR` vs `Business Cloud API`), authorized senders (`Reply as` per team member), and cross-account reply lock; interactive QR/Cloud API pairing & authorization flow; and safe account deletion with an explicit target-account migration chooser (migrating chats, rules, `replyAcc`, and queued schedules with zero orphans).
- **Team Roles, Account Access Matrix & Acting Admin Preview (`Settings → Team & access` & Workspace menu)**: Added 4 roles (`Head Admin`, `Supervisor`, `Agent`, `Viewer`), 1-click inline WhatsApp account access pills per staff member, and an interactive **"Acting as (role preview)"** switcher so admins can immediately test `Reply as` permissions, lockouts, and role restrictions live.
- **Direct Order Tracking Verification & Chat → Handover Flow**: Added 1-click `Verify tracking` directly inside the Order details modal (plus prefilled `Create tracking task`), added `Handover` directly into the thread `…` menu, Command Palette, and interactive Work shelf, and added a `VIP customer` toggle in Contact Details & Edit Contact.

### Fixed
- **Broken `Reply as` & `Switch chat` modals**: Eliminated `.switch-row span { flex: 1 }` specificity collision that stretched `.sender-dot` to 50% width in `Reply as` and distorted customer photos into wide ovals in `Switch chat`. `Reply as` now enforces per-admin authorization, group line-locks, and cross-account policy with a direct `Manage accounts & access` link.
- **Full-workspace UI & UX bug sweep**:
  - Restored circular reaction picker buttons (`.reaction-popup button`) and right-aligned checkmarks across all popup menus; fixed `placePopup()` so left-edge menus anchor flush with their trigger.
  - Fixed `D.prefs.lang` → `D.prefs.language` in the left rail so Indonesian mode translates tooltips and expanded labels; fixed `wbBtn` argument order on Composer schedule button; routed paused-schedule amber indicator to `Tasks` (where scheduled messages live) and added an authorized sender selector to `Schedule message`.
  - Fixed `Operations` reload tab persistence, unwrapped stretched `Turn quote into task` button, fixed `+7 days` routine math, prevented duplicate incident notes, and replaced ghost staff name in CSV template.
  - Added confirmation dialog before `Import JSON` overwrites workspace data, moved `Data & backup` into its own Settings tab, standardized red `.btn.danger` across all destructive confirmations, grouped `Work notifications` by category (and re-armed unread badge on new events), fixed `Enter` key in `Jump to` Grid mode, fixed `newChat` inbox sorting (`sentAt`), cleaned up referential integrity on Chat/Account/Staff deletion, and fixed `english.js`/`locale-data.js` mistranslations (`Settings scope`, `Accent color`, `Pilih` regex).

## [v0.3.5] - 2026-12-04

### Added
- **Universal `⋯` Media Display Mode Switcher (`Grid` / `1-row image` / `Text only`)**: Added a persistent display-view menu (`D.prefs.mediaView`) in both the **Inspector `Media` tab** and the **`Jump to` / Media Library** page so users can toggle seamlessly between 2-column image thumbnails, 1-row image list cards, and compact text-only rows.

### Fixed
- **Inspector `Search messages` panel**: Standardized the header (`Search messages` left + `×` right), upgraded the input to a pill search field, and styled `Older` / `Newer` as uniform secondary buttons with directional chevrons.
- **Tool-page left-edge alignment**: Aligned `.stack`, `.ai-panel`, and `.formstack` to the same `1320px` container axis as `.pagehead` and `.subbar` across `Handover`, `Team operations`, `AI assistant`, `Automations`, and `Settings`.
- **Clean `Reports` & `Lists` copy**: Fixed `Reports → Latest activity` status translation (`Chat moved to In progress / Done / New / Waiting`) and removed repeated `"Time unavailable"` clutter from `Lists`.

## [v0.3.4] - 2026-12-04

### Changed
- **Redesigned Inspector `Work` tab**: Replaced the cluttered 7-section wall of `"Nothing here yet"` and unstyled text links with a clean 3-button quick-action bar (`+ Task`, `Schedule`, `Group`), elevated count-badged section cards (`Tasks`, amber-tinted `Internal notes`, `Scheduled`, `Handover`, `Groups`, `Starred`, `Pins` shown only when populated), and a single quiet summary line for empty buckets.
- **Redesigned Inspector `Media` tab**: Added a WhatsApp-style 2-column image thumbnail grid with live image previews, structured document cards, pill file filter input with search icon, and a clean `All files ›` link.
- **Polished Inspector `Assistant` tab**: Consolidated the active-chat header into a single-row pill (`Current chat` + `Nadia Putri ›`) and upgraded Quick Actions into crisp card buttons matching `Details`, `Media`, and `Work`.

## [v0.3.3] - 2026-12-04

### Added
- **1-click Expand / Collapse Sidebar toggle**: Keep the slim `60px` WhatsApp icon-only rail by default, or click the sidebar toggle (`panel-left`) to expand to a `196px` labeled navigation rail with inline counts/dots and user profile summary (persisted across sessions; redundant right-side tooltips auto-hide when expanded).
- **Live context in sidebar hover tooltips**: Collapsed rail tooltips now display real-time counts (`Inbox · 10 unread`, `Tasks and reminders · 3 open`, `Handover · N pending`, `Team operations · N paused`), plus a subtle amber indicator dot on `Operations` when scheduled messages are paused.

### Changed
- **Standardized sidebar utility footer**: Reorganized the bottom utility group with a hairline divider into `Expand/Collapse` → `Shortcuts (?)` → `Settings` → `Profile (AR)` pinned at the bottom, and added a crisp hairline ring around the `AR` avatar.

## [v0.3.2] - 2026-12-04

### Changed
- **WhatsApp-style slim icon-only left rail**: Narrowed the left navigation rail to `60px` with clean `40px` circular icon buttons, no text labels underneath on desktop, a green unread count badge on `Inbox`, and green activity dots on `Tasks` / `Shift` (mobile bottom bar keeps labels).
- **Icon-only Inspector tabs with emerald bottom underline**: Reverted Inspector tabs (`Assistant`, `Details`, `Media`, `Work`) to clean icons with a crisp `2px` emerald bottom underline on the active tab and hover overlay labels below.
- **Universal WhatsApp-style floating hover overlay tooltips**: Added an instant, high-contrast floating tooltip pill (`#sela-tooltip`, crisp white in Dark mode / dark slate in Light mode) across all icon-only controls — popping to the right of left-rail icons, below topbar/inspector/thread icons, and above composer icons with automatic viewport clamping.
- **WhatsApp-style Inbox search & pill filter chips**: Upgraded the Inbox search bar to a clean pill input and filter tabs (`All`, `Unread`, `Favorites`, `Groups`, `Archived`) to sleek outlined pill chips with emerald active tint.

## [v0.3.1] - 2026-12-04

### Fixed
- **Unified outer focus highlight ring across all inputs**: Eliminated double square browser focus outlines sticking out of rounded composite containers (`#composer`, `.composer.isnote`, `#search-list`, `#desk-prompt`, `#cmd-query`, `.search-nav input`) and removed jagged native resize handles. Every input card now displays a single smooth outer `:focus-within` halo — emerald for customer chat/search/AI/forms, warm amber for Internal Note mode, and a subtle bottom accent in the Command Palette.
- **Composer bottom bar vertical centering**: Removed legacy `margin-bottom: 9px` on `.compose-tools` that pushed `+`, `😊`, `⚡`, and `Draft with AI` upward by 6.5px–9px relative to `📅` / `Send` / `Save note`, and unified toolbar icons and `Draft with AI` to `30px` (`0px` vertical midpoint delta across the bar).
- **Centered topbar search trigger**: Converted desktop `.worktop` to a balanced 3-column grid (`minmax(0, 1fr) minmax(240px, 380px) minmax(0, 1fr)`), reducing the `Search, jump, or run a command…` horizontal center offset from `57px` to `1px` while preserving mobile flex layout (`≤640px`).
- **Unified segmented-pill tab highlight style**: Aligned `.filtertabs`, `.inspect-tabtrack`, `.composetabs`, and `.seg` onto one identical recessed track + elevated active pill design (with amber styling in Internal Note mode).
- **Inspector `Assistant` tab overflow**: Wrapped Inspector tabs in a 4-column equal-width `.inspect-tabtrack` alongside `×` so labels stay centered inside their active pill with zero overflow or collision.
- **Symmetrical filter & action bar controls**: Left-aligned both `All accounts ▾` and `All lists ▾` (`32px` twins), normalized all `.threadhead`, `.worktop`, and `.listtitle` icon buttons to `30px`, matched `.tool-close-btn` to `32px`, tightened `.unread` badges into clean `18px` pills, and aligned `.rowmore` hover menus cleanly inside chat rows.
- **Assistant context copy**: Fixed mixed EN/ID text and missing space (`pesanan#NS-1042`) in the Inspector Assistant summary.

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
