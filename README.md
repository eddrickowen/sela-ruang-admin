# Sela Ruang Admin · v0.5.0 review

Sela brings work from several WhatsApp-style accounts into one inbox. A sales admin can find a transfer receipt, give the follow-up to a colleague and return to the original conversation.

**Use sample data only.** Account connections, messages and team members are simulated. This build cannot link a personal WhatsApp number, import an employee’s chat history or share work between computers. Data lives in the current browser profile. Switching the acting team member demonstrates permissions without authenticating anyone.

## Try the review build

Download [sela-standalone.html](./sela-standalone.html) with GitHub’s **Download raw file** button and open it in a desktop browser. For a stable local origin, run `python3 -m http.server 8000 --bind 127.0.0.1` in the repository and visit [the workspace](http://127.0.0.1:8000/). The standalone file and the hosted site have separate browser storage.

### Collect payment evidence across accounts

1. In Nadia Putri’s chat, open the menu on the dispatch image. Choose **Save to list** and name it **BookD Transfer**. For several messages, use **Select messages** and then **Save to list**.
2. In Tim Gudang, save the PDF to the same list. This adds references to the selected messages. It sends nothing to either conversation.
3. Open **Lists → BookD Transfer**. The timeline shows the originating chat and account. Choose a day in Jakarta time (WIB), filter for images or files, or search for a filename. Select the thumbnail for a larger view.
4. Choose **+ Task** under the image. Set an owner and deadline. Open **Tasks** and search for `dispatch` to find the follow-up through its original attachment. Open the task to mark it done or review its source.
5. Choose **Go to message** to see the surrounding conversation. Check the sender in the composer before replying.

### Collect matching messages automatically

Choose **Configure list** and enter `dispatch, resi` as alternative matches. Optionally narrow the results to images or documents. Choose **Add source chats** and select the chats to follow. Matches include current and future messages in those chats.

- The filter checks text and filenames. It cannot read text printed inside a photo.
- With empty filters, source chats contribute their complete visible history and linked tasks. With filters, tasks appear when linked to a matching message. Manually saved messages appear regardless of the automatic filters.
- Messages are grouped by their sent day and tasks by their due day. The same message appears only once. Unsaving a message leaves it visible if an automatic rule still matches.
- These lists organize work inside Sela. They never create WhatsApp groups or forward messages. This local demo has no private list permissions.

### Hand over a conversation

Use **Unassigned → Take chat** to claim a conversation. Add a follow-up, then request a handover from **Work**. Switch the acting team member to the recipient, open **Handovers to me** and accept. The previous owner’s open tasks move with the chat. Completed tasks and work assigned to other people keep their owners. Sender access is configured separately in Settings.

**Needs reply** follows the direction of the last available message and the case status. Opening a chat or adding a team note leaves it in the queue. An outgoing reply moves it to **Waiting for customer**. **Resolve** closes the conversation. Simulated incoming messages reopen it. Follow-ups stay open until completed separately.

## Version plan

| Version | Scope |
| --- | --- |
| v0.5.0 | Review the local inbox, lists, task and handover experience on a separate branch. |
| v0.6.0 proposal | Add authenticated users, shared storage, per-account access and explicit sharing of work messages. Test concurrent edits, attachment access, audit history and recovery on two devices. |
| v0.7.0 proposal | Pilot a supported WhatsApp connection with consented test numbers. Verify which account types, group workflows and history are available, then test message delivery, retries and disconnects. |
| v1.0 decision | Require successful daily use by a pilot team, confirmed privacy boundaries and tested backup and recovery before company rollout. |

Verify personal-number and group support with the provider before committing to an integration. A WhatsApp Business API connection does not grant access to employees’ personal inboxes. The pilot must allow a colleague to work on shared evidence without exposing unrelated personal messages or requiring another employee’s password, phone or PC. AI and CSV improvements can follow the core workflow.

The review branch leaves the main GitHub Pages site unchanged. Create the release tag after approval.

## Development checks

With Python Playwright and Chromium installed, run the following commands from the repository root.

```sh
python3 build-standalone.py
python3 tests/test_workspace.py
```

The browser tests cover both the source page and the generated standalone file. See the [changelog](CHANGELOG.md) for details.
