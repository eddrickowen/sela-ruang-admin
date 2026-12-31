'use strict';

const daily = {
  lists: {},
  handoverView: 'incoming',
  async open(name) {
    await this.load(name);
    show(name);
  },
  async load(name) {
    const employee = data.me;
    const items = await api('/api/' + name);
    if (employee !== data?.me || JSON.stringify(items) === JSON.stringify(this.lists[name]))
      return false;
    this.lists[name] = items;
    return true;
  },
  panel(name) {
    const items = this.lists[name] || [];
    if (name === 'updates') {
      return `<div class="stack">
        ${items.some((item) => !item.seen) ? button('read-all-updates', 'Mark all read') : ''}
        ${
          items
            .map((item) => {
              const title = item.kind[0].toUpperCase() + item.kind.slice(1);
              return `<article class="card update-card ${item.seen ? '' : 'unread-update'}">
            <b>${esc(title)}${item.seen ? '' : ' <small class="good">Unread</small>'}</b>
            <small>${esc(item.name)} · ${esc(item.account)}</small>
            <small>${item.kind === 'task due' ? 'Due ' : esc(nameOf(item.actor)) + ' · '}${when(item.created)}</small>
            <div class="row wrap">${button('open-update', 'Open', String(item.id))}${button('dismiss-update', 'Dismiss', String(item.id))}</div>
          </article>`;
            })
            .join('') ||
          '<p>You’re caught up. New assignments, reply activity and handovers appear here.</p>'
        }
      </div>`;
    }
    const rows = items.filter((item) => {
      if (this.handoverView === 'history') return item.status !== 'pending';
      return (
        item.status === 'pending' &&
        item[this.handoverView === 'incoming' ? 'recipient' : 'sender'] === data.me
      );
    });
    return `<div class="stack">
      <div class="tabs" role="group" aria-label="Handover view">
        ${[
          ['incoming', 'Incoming'],
          ['sent', 'Sent'],
          ['history', 'History'],
        ]
          .map(
            ([value, label]) =>
              `<button data-act="handover-view" data-id="${value}" aria-pressed="${this.handoverView === value}">${label}</button>`,
          )
          .join('')}
      </div>
      ${
        rows
          .map(
            (item) => `<article class="card">
        <b>${esc(item.name)}</b>
        <small>${esc(item.account)} · ${esc(item.status)}</small>
        <small>${esc(nameOf(item.sender))} → ${esc(nameOf(item.recipient))}</small>
        <p>${esc(item.note)}</p>${button('open-handover', 'Open handover', item.chat + '/' + item.id)}
      </article>`,
          )
          .join('') || '<p>No handovers in this view.</p>'
      }
      </div>`;
  },
  async seen({ force = false } = {}) {
    if (!chat || document.hidden || !$('#timeline').getClientRects().length) return;
    const id = chat.id;
    const last = chat.messages.at(-1);
    const entry = data.chats.find((item) => item.id === id);
    if (!entry?.unread || !last || this.marking === last.id) return;
    const timeline = $('#timeline');
    if (!force && timeline.scrollHeight - timeline.scrollTop - timeline.clientHeight > 50) return;
    this.marking = last.id;
    try {
      await api('/api/chats/' + id + '/seen', { message: last.id });
      if (chat?.id === id && chat.messages.at(-1)?.id === last.id) {
        const current = data.chats.find((item) => item.id === id);
        current.unread = 0;
        sidebar();
      }
    } finally {
      if (this.marking === last.id) this.marking = null;
    }
  },
};

const replies = {
  items: new Map(),
  clear() {
    for (const draft of this.items.values()) clearTimeout(draft.timer);
    this.items.clear();
  },
  prune() {
    for (const [id, draft] of this.items) {
      const line = lineOf(data.chats.find((item) => item.id === id)?.line);
      if (line && ['draft', 'owner'].includes(line.role)) continue;
      clearTimeout(draft.timer);
      this.items.delete(id);
    }
  },
  sync(detail) {
    if (!detail?.reply_buffer) return;
    const server = detail.reply_buffer;
    const local = this.items.get(detail.id);
    if (!local) {
      this.items.set(detail.id, { ...server, saved: server.body });
    } else if (server.version > local.version && !local.pending) {
      if (local.body === local.saved || local.body === server.body) {
        Object.assign(local, server, { saved: server.body, conflict: null, error: null });
      } else {
        local.conflict = server;
      }
    }
    this.paint(detail.id);
  },
  change(id, body) {
    const draft = this.items.get(id);
    draft.body = body;
    draft.error = null;
    clearTimeout(draft.timer);
    if (!draft.conflict) {
      draft.timer = setTimeout(() => this.flush(id).catch(() => {}), 450);
    }
    this.paint(id);
  },
  async flush(id) {
    const draft = this.items.get(id);
    if (!draft) throw new Error('Reload this chat before preparing a reply.');
    clearTimeout(draft.timer);
    if (draft.conflict) throw new Error('Choose which version to keep before sharing.');
    if (draft.pending) {
      await draft.pending;
      return this.flush(id);
    }
    if (draft.body === draft.saved) return draft.version;
    const body = draft.body;
    const path = '/api/chats/' + id;
    draft.pending = (async () => {
      try {
        const result = await api(path + '/reply-buffer', { body, version: draft.version });
        Object.assign(draft, { version: result.version, saved: result.body, error: null });
      } catch (error) {
        if (error.status === 409 && error.message.includes('another device')) {
          const latest = await api(path);
          draft.conflict = latest.reply_buffer;
        } else draft.error = error.message;
        throw error;
      } finally {
        draft.pending = null;
        this.paint(id);
      }
    })();
    this.paint(id);
    await draft.pending;
    return draft.version;
  },
  async choose(id, keepMine) {
    const draft = this.items.get(id);
    const remote = draft?.conflict;
    if (!remote) return;
    Object.assign(draft, {
      body: keepMine ? draft.body : remote.body,
      saved: remote.body,
      version: remote.version,
      conflict: null,
      error: null,
    });
    this.paint(id);
    if (keepMine) await this.flush(id);
  },
  paint(id) {
    const form = $('#compose');
    if (!form || chat?.id !== id || form.elements.kind.value !== 'draft') return;
    const draft = this.items.get(id);
    if (!draft) return;
    const input = form.elements.body;
    if (input.value !== draft.body) input.value = draft.body;
    const status = $('#draft-status');
    status.hidden = false;
    const label = draft.conflict
      ? 'This reply was edited on another device.'
      : draft.error
        ? 'Couldn’t save. Your text is still here.'
        : draft.pending
          ? 'Saving privately…'
          : draft.body !== draft.saved
            ? 'Waiting to save…'
            : draft.body
              ? 'Saved privately'
              : 'Only visible to you until you share it.';
    const notice = status.querySelector('small');
    if (notice.textContent !== label) notice.textContent = label;
    status.classList.toggle('draft-conflict', !!draft.conflict);
    const comparison = $('#draft-compare');
    comparison.hidden = !draft.conflict;
    comparison.querySelector('p').textContent = draft.conflict?.body || 'No saved text.';
    $('[data-act=draft-keep]').hidden = $('[data-act=draft-use]').hidden = !draft.conflict;
    $('[data-act=draft-retry]').hidden = !draft.error || !!draft.conflict;
    form.querySelector('button.primary').disabled = !!draft.conflict;
  },
};
