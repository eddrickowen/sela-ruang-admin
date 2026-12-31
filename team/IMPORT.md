# Sela v0.8.0 · Bring selected WhatsApp messages into a task

[Get the interactive preview](./docs/Sela-v0.8.0-preview.html) using GitHub’s **Download raw file** button. Open it in a browser and try the sample order. This copy runs locally and saves nothing.

Alya and Rani work on the same order. Alya has a group conversation on her phone. Rani needs the pickup request and label. She can do the follow-up in Sela with her own employee login.

This is a **manual import pilot**. The examples use sample data in separate browser sessions. The private server never needs a WhatsApp login. It cannot monitor a personal account or confirm delivery.

## 1. Choose the destination

In **New chat** choose a contact or **WhatsApp group**. A contact uses a number with its country code. A group uses a name only. The group is a shared record in Sela. Creating it neither creates a group in WhatsApp nor adds its members to Sela.

Open **Work → Import from WhatsApp**. In an empty chat you can also choose **Import messages**. Paste timestamped text copied from WhatsApp or choose a UTF-8 text export. Extract .txt from a ZIP on your own device first. Check day/month versus month/day before previewing.

## 2. Pick only work messages

Nothing is selected initially. Filter by sender, date or message text. Choose up to 30 entries, then use **Selected only** to check the selection across filters. The original text and the search in this panel stay in the current tab.

![Two messages selected in the import panel](./docs/choose.png)

## 3. Check the audience and attachments

Confirm the account and destination. Everyone with access to the selected account can read its shared history, including people granted access later. Give the selection an optional name to make a message group within the chat. Attach an image or PDF to an individual message when needed. Review all lines before sharing. Use **Back** to change the selection or **Cancel** to discard it.

![Reviewing the destination, selected messages and shipping label](./docs/review.png)

## 4. Hand over the task

After sharing, choose **Create linked task** on the message group. Rani can inspect the source messages, find them by sender or filename and take over the work. The displayed phone time comes from the supplied text. Sela separately records the sharing employee and time in WIB.

![Sales admin reviewing the shared messages, original shipping label and linked follow-up](./docs/linked.png)

The account owner still sends replies manually. For a contact, check the recipient and active number before using **Open WhatsApp**. For a group, locate it in WhatsApp yourself and check the members. Sela never builds a contact link from a group member's number.

## Import boundaries

- Supported examples include `31/12/26, 09.01 - Rani: Ready`, `[31/12/2026, 09:01:02] Rani: Ready` and `[09:01, 31/12/26] Rani: Ready`. Multiline text is kept. Other formats can be skipped or treated as continuation lines. Check every selected entry. Names and original times are unverified.
- Limit the source to 2 MiB, messages to 5,000 characters each and all selected files to 3 MiB total. Choose JPEG, PNG, WebP or PDF files yourself. Media placeholders are plain text. Files may contain private metadata.
- The server checks current account access and audience before saving the batch in a single transaction. Review members again if access changes.
- Repeating a selection in the same chat reuses exact matches based on sender, phone time, text, filename and file bytes. A timestamp without seconds can merge identical messages sent in the same minute. A changed spelling, timestamp or file can create a separate entry.
- Canceling before sharing clears the panel. Closing a tab after pressing **Share** cannot recall a request already received by the server. Check the thread before retrying if the network fails.

## What still needs verification

[Meta's official Cloud API examples](https://github.com/fbsamples/whatsapp-api-examples) cover the WhatsApp Business Platform. They do not establish personal Messenger account eligibility. Before building a live connector, confirm an authorized provider supports ordinary personal numbers, group conversations, history, media and access withdrawal. Test reconnection and delivery with consenting employees on real devices. This pilot has no live provider integration.

[Server setup](./README.md) · [Employee access and handover walkthrough](./WALKTHROUGH.md)
