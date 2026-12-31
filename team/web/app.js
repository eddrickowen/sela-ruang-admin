'use strict';
const $ = (selector) => document.querySelector(selector);
const esc = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch],
  );
const when = (seconds) =>
  new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  }).format(new Date(seconds * 1000)) + ' WIB';
const button = (act, title, id = '', cls = '') =>
  `<button type="button" class="${cls}" data-act="${act}" data-id="${esc(id)}">${esc(title)}</button>`;
const option = (id, name, current) =>
  `<option value="${esc(id)}" ${current === id ? 'selected' : ''}>${esc(name)}</option>`;
const empty = (title, copy, actions = '') =>
  `<div class="empty"><img alt="" src="/sela.svg"><h2>${title}</h2><p>${copy}</p>${actions}</div>`;
const roles = {
  none: 'No access',
  read: 'View only',
  work: 'Coordinate',
  draft: 'Prepare replies',
  owner: 'Account owner',
};
const kinds = { shared: 'Shared from WhatsApp', note: 'Internal note', draft: 'Reply draft' };
const nonce = () => crypto.randomUUID().replaceAll('-', '');
let data,
  chat,
  screen = 'work',
  filter = 'all',
  scope = '',
  selection = new Set(),
  groupRefs = [],
  refreshId = 0;
// Unsaved text never leaves this tab. Keep private notes separate from outgoing replies.
const buffers = new Map();
const reviewedReaders = new Map();
const bufferKey = (kind) => chat.id + '/' + kind;
let activityFilter = '',
  searchTimer,
  searchRevision = 0;
const person = (id) => data.people.find((p) => p.id === id);
const nameOf = (id) => person(id)?.name || 'Former employee';
const lineOf = (id) => data.lines.find((l) => l.id === id);
const role = (line, id) =>
  line.owner === id ? 'owner' : line.grants.find((g) => g.employee === id)?.permission || 'none';
const team = (line) => data.people.filter((p) => p.enabled && role(line, p.id) !== 'none');
const editors = (line) => team(line).filter((p) => role(line, p.id) !== 'read');
const writable = (line) => line && line.role !== 'read';
const chatUrl = () => '/api/chats/' + chat.id;
const currentLine = () => chat && lineOf(chat.line);
const selected = (id) => (selection.has(id) ? 'checked' : '');
function notice(text) {
  const el = $('#notice');
  el.textContent = text;
  el.hidden = false;
  clearTimeout(notice.timer);
  notice.timer = setTimeout(() => (el.hidden = true), 4200);
}
function reset() {
  refreshId++;
  searchRevision++;
  clearTimeout(searchTimer);
  data = chat = null;
  buffers.clear();
  reviewedReaders.clear();
  replies.clear();
  evidence.reset();
  daily.lists = {};
  daily.marking = null;
  daily.handoverView = 'incoming';
  $('#connection').hidden = true;
  queue.reset();
  employeeAdmin.clear();
  activityFilter = accountId = draftId = '';
  $('#app').classList.remove('panel', 'thread');
  selection.clear();
  groupRefs = [];
  filter = 'all';
  scope = '';
  screen = 'work';
  $('#app').hidden = true;
  $('#login').hidden = false;
  $('#credentials').reset();
  $('#credentials').hidden = false;
  $('#activate-employee').reset();
  $('#activate-employee').hidden = true;
  $('#search').value = '';
  for (const id of [
    'chats',
    'headline',
    'timeline',
    'panel',
    'write',
    'profile',
    'accounts',
    'panel-title',
  ])
    $('#' + id).replaceChildren();
}
async function api(path, payload) {
  const opts = payload
    ? {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Sela-Employee': data?.me || '' },
        body: JSON.stringify(payload),
      }
    : data && path !== '/api/workspace'
      ? { headers: { 'X-Sela-Employee': data.me } }
      : {};
  const employee = data?.me;
  let response;
  try {
    response = await fetch(path, { ...opts, signal: AbortSignal.timeout(12000) });
  } catch {
    if (data) $('#connection').hidden = false;
    throw new Error('Connection lost. Try again when you’re online.');
  }
  if (response.status === 401) {
    if (data && employee === data.me) reset();
    else if (path === '/api/login') $('#credentials').elements.password.value = '';
  }
  const result = await response.json().catch(() => ({}));
  if (
    response.status === 409 &&
    result.detail === 'Your session changed. Reload the workspace.' &&
    data &&
    employee === data.me
  )
    reset();
  if (!response.ok) {
    const error = new Error(
      result.detail || 'Unable to complete that action. Refresh and try again.',
    );
    error.status = response.status;
    if (data && response.status >= 500) $('#connection').hidden = false;
    throw error;
  }
  return result;
}
function route(id = '', task = '') {
  history.replaceState(
    null,
    '',
    id ? '#chat/' + id + (task ? '/task/' + task : '') : location.pathname,
  );
}
async function refresh(background = false) {
  const token = ++refreshId;
  const [, id, , tid] = location.hash.slice(1).split('/');
  const next = await api('/api/workspace');
  if (token !== refreshId) return;
  if (data && next.me !== data.me) {
    reset();
    notice('The signed-in employee changed. Sign in again.');
    return;
  }
  const previous = data;
  const available = next.chats.some((c) => c.id === id);
  $('#connection').hidden = true;
  if (background && JSON.stringify(next) === JSON.stringify(data)) {
    if (available && chat?.id === id && $('#compose')?.elements.kind.value === 'draft') {
      const current = await api('/api/chats/' + id);
      if (token !== refreshId) return;
      replies.sync(current);
    }
    const panelName = screen;
    if (
      ['updates', 'handovers'].includes(panelName) &&
      (await daily.load(panelName)) &&
      token === refreshId &&
      panelName === screen
    )
      panel();
    return;
  }
  let detail = null;
  if (available) detail = await api('/api/chats/' + id);
  if (token !== refreshId) return;
  const same = detail && chat?.id === detail.id;
  const accessChanged = JSON.stringify(previous?.lines) !== JSON.stringify(next.lines);
  if (!same || accessChanged) {
    selection.clear();
    groupRefs = [];
    if (accessChanged) $('#chats').replaceChildren();
    if (screen === 'edit-task') screen = 'work';
    if (accessChanged && ['task', 'bundle', 'handover', 'review', 'import'].includes(screen))
      screen = 'work';
  }
  data = next;
  chat = detail;
  replies.sync(detail);
  if (accessChanged) {
    replies.prune();
    for (const key of reviewedReaders.keys()) {
      const [cid, kind] = key.split('/');
      const line = lineOf(data.chats.find((record) => record.id === cid)?.line);
      if (!writable(line) || (kind === 'draft' && !['owner', 'draft'].includes(line.role)))
        reviewedReaders.delete(key);
    }
    for (const key of buffers.keys()) {
      const [cid, kind] = key.split('/');
      const l = lineOf(data.chats.find((c) => c.id === cid)?.line);
      if (!writable(l) || (kind === 'draft' && !['owner', 'draft'].includes(l.role)))
        buffers.delete(key);
    }
  }
  if (id && !available) {
    if (screen === 'evidence') route();
    else {
      screen = 'work';
      $('#app').classList.remove('panel');
    }
  }
  if (scope && !lineOf(scope)) scope = '';
  if (screen === 'employees' && !data.admin) {
    screen = 'work';
    employeeAdmin.clear();
  }
  if (
    !chat &&
    ![
      'accounts',
      'new-chat',
      'employees',
      'updates',
      'handovers',
      'evidence',
      'save-evidence',
    ].includes(screen)
  )
    screen = 'work';
  $('#login').hidden = true;
  $('#app').hidden = false;
  $('#app').classList.toggle('thread', !!id);
  $('#profile').textContent = nameOf(data.me) + ' · ' + person(data.me).login;
  $('#accounts').innerHTML =
    option('', 'All accounts', scope) + data.lines.map((l) => option(l.id, l.name, scope)).join('');
  sidebar();
  const keep = background && same && !accessChanged;
  const sameRole =
    same && previous?.lines.find((line) => line.id === detail.line)?.role === currentLine()?.role;
  thread(keep, background && sameRole && previous.uploads === next.uploads);
  if (screen === 'evidence') {
    if (accessChanged) await evidence.refresh(true);
  } else if (['updates', 'handovers'].includes(screen)) {
    if ((await daily.load(screen)) && token === refreshId) panel();
  } else if (!keep || !$('#panel form') || ['work', 'activity'].includes(screen)) panel();
  if (screen === 'edit-task' && $('#follow')) {
    const form = $('#follow');
    const changed =
      chat?.tasks.find((t) => t.id === form.dataset.id)?.version !== Number(form.dataset.version);
    $('#new-version').hidden = !changed;
    form.querySelector('button.primary').disabled = changed;
  }
  if (!tid && !background && screen === 'work') daily.seen({ force: true }).catch(() => {});
  if (tid && !background && chat && screen === 'work') {
    if (!chat.tasks.some((t) => t.id === tid)) notice('This task is unavailable.');
    else {
      $('#app').classList.add('panel');
      focusItem('t-' + tid);
    }
  }
}
function sidebar() {
  const term = $('#search').value.trim().toLowerCase();
  const inbox = data.chats.filter((c) => !scope || c.line === scope);
  queue.controls(inbox);
  $('#updates-count').textContent = data.updates || '';
  const archiveUnread = inbox.filter((c) => c.archived && c.unread).length;
  $('#chat-view option[value=archived]').textContent =
    'Archived' + (archiveUnread ? ` (${archiveUnread} unread)` : '');
  $('#chat-view').value = ['unread', 'favorites', 'archived'].includes(filter) ? filter : '';
  const revision = ++searchRevision;
  clearTimeout(searchTimer);
  $('[data-act=new-chat]').disabled = !data.lines.some(writable);
  if (queue.active) {
    if (term) searchTimer = setTimeout(() => queue.load(revision, scope, term), 180);
    else queue.load(revision, scope, term);
    return;
  }
  $('#chats').removeAttribute('aria-busy');
  const chats = inbox
    .filter((c) => {
      if (filter === 'incoming') return c.pending === data.me;
      if (filter === 'archived') return c.archived;
      if (c.archived) return false;
      if (filter === 'mine') return c.owner === data.me || c.my_tasks;
      if (filter === 'unread') return c.unread;
      if (filter === 'favorites') return c.favorite;
      return true;
    })
    .filter((c) => [c.phone, c.name, lineOf(c.line).name].join(' ').toLowerCase().includes(term))
    .sort((a, b) => b.pinned - a.pinned || b.latest - a.latest);
  for (const b of document.querySelectorAll('.inbox-shortcuts button'))
    b.setAttribute('aria-pressed', b.dataset.act === filter);
  const count = inbox.filter((c) => c.pending === data.me).length;
  $('[data-act=incoming]').textContent = 'Incoming' + (count ? ' ' + count : '');
  $('#chats').innerHTML =
    chats
      .map(
        (
          c,
        ) => `<button type="button" data-act="chat" data-id="${c.id}" class="chat ${chat?.id === c.id ? 'selected' : ''}">
    <i class="avatar">${esc(c.name.slice(0, 1).toUpperCase())}</i><span><b>${esc(c.name)}</b>
    ${c.unread || c.pinned || c.favorite ? `<span class="chat-flags">${c.pinned ? '<small>Pinned</small>' : ''}${c.favorite ? '<small>Favorite</small>' : ''}${c.unread ? '<small class="unread-count">' + c.unread + ' unread</small>' : ''}</span>` : ''}
    <small>${c.phone ? '' : 'Group · '}${esc(lineOf(c.line).name)} · ${esc(nameOf(c.owner))}</small>
    ${c.preview ? '<small class="preview">' + esc(c.preview) + '</small>' : ''}
    ${c.pending ? '<small class="warn">' + (c.pending === data.me ? 'Review handover' : 'Handover pending') + '</small>' : ''}
    ${c.open_tasks ? '<small class="good">' + c.open_tasks + ' open task' + (c.open_tasks === 1 ? '' : 's') + (c.my_tasks ? ' · ' + c.my_tasks + ' for you' : '') + '</small>' : ''}</span></button>`,
      )
      .join('') ||
    '<div class="empty"><p>' +
      (data.lines.length
        ? 'No conversations in this view.'
        : 'Create a private account space or ask a colleague to share access.') +
      '</p></div>';
  if (!term) return;
  if (!chats.length) $('#chats').replaceChildren();
  $('#chats').insertAdjacentHTML(
    'beforeend',
    '<div id="results" aria-live="polite">Searching shared work…</div>',
  );
  searchTimer = setTimeout(async () => {
    try {
      const results = await api('/api/search', { query: term, line: scope || null, view: filter });
      if (revision !== searchRevision) return;
      const labels = { message: 'Message', task: 'Task', group: 'Group', handover: 'Handover' };
      const hits = results.items
        .map((hit) => {
          const c = data.chats.find((c) => c.id === hit.chat);
          if (!c) return '';
          return `<button class="hit" data-act="match" data-id="${c.id}/${hit.kind}/${hit.id}">
        <small>${labels[hit.kind]} · ${esc(c.name)} · ${esc(lineOf(c.line).name)}</small>
        ${esc(hit.label)}${hit.filename ? '<small>' + esc(hit.filename) + '</small>' : ''}</button>`;
        })
        .join('');
      $('#results').innerHTML =
        hits + (results.more ? '<p>Showing 50 matches. Try a more specific term.</p>' : '') ||
        '<p>No matching work in this view.</p>';
    } catch (e) {
      if (revision === searchRevision) $('#results').textContent = e.message;
    }
  }, 240);
}
function message(m) {
  const owner = currentLine().role === 'owner',
    draft = m.kind === 'draft';
  const file = m.filename
    ? `<a href="/api/files/${m.id}" target="_blank" rel="noopener">${m.mime.startsWith('image/') ? `<img loading="lazy" alt="" src="/api/files/${m.id}">` : ''}${esc(m.filename)}</a>`
    : '';
  const status = draft
    ? `<small>${m.receipt ? 'Owner reported · ' + esc(m.receipt) : 'Waiting for ' + esc(nameOf(currentLine().owner))}</small>`
    : '';
  return `<article id="m-${m.id}" class="entry ${m.kind}">${writable(currentLine()) ? `<input type="checkbox" aria-label="Select message from ${esc(nameOf(m.author))} at ${when(m.created)}" data-message="${m.id}" ${selected(m.id)}>` : ''}
    <div class="bubble">${
      m.sender
        ? `<small class="from-export"><b>${esc(m.sender)}</b> · ${SelaImport.timeLabel(m.phone_time)} (phone)</small>`
        : `<small>${kinds[m.kind]} · ${esc(nameOf(m.author))}</small>`
    }<p>${esc(m.body)}</p>${file}
    <time>${m.sender ? 'Shared by ' + esc(nameOf(m.author)) + ' · ' : ''}${when(m.created)}</time>${status}
    ${owner && draft && m.receipt !== 'sent manually' ? button('review-draft', 'Review reply', m.id) : ''}</div></article>`;
}
function thread(keep, keepComposer = keep) {
  const timeline = $('#timeline');
  if (!chat) {
    $('#headline').innerHTML = button('back', 'Inbox', '', 'back-chat') + '<h2>Shared work</h2>';
    timeline.innerHTML = location.hash
      ? empty(
          'Chat unavailable',
          'Check the link or ask the account owner for access.',
          evidence.returnTo
            ? button('evidence-return', 'Return to evidence')
            : button('back', 'Return to inbox'),
        )
      : empty(
          'Only share what the team needs',
          'Start with a work conversation. Your personal WhatsApp history stays on your phone.',
          data.lines.some(writable)
            ? button('new-chat', 'New chat', '', 'primary')
            : button('accounts', 'Manage accounts', '', 'primary'),
        );
    $('#write').replaceChildren();
    return;
  }
  const l = currentLine();
  $('#headline').innerHTML =
    `<button id="back" data-act="back" aria-label="Back to inbox">←</button>
    <div><h2>${esc(chat.name)}</h2><small>${esc(l.name)} · ${chat.phone ? '+' + chat.phone : 'WhatsApp group'}</small></div>
    ${evidence.returnTo ? button('evidence-return', 'Evidence', '', 'return-evidence') : button('copy', 'Copy link', chat.id, 'wide')}${button('work', 'Work' + (chat.transfers.some((t) => t.status === 'pending') ? ' •' : ''), '', 'work-toggle')}`;
  const follow = !keep || timeline.scrollHeight - timeline.clientHeight - timeline.scrollTop < 50;
  const top = timeline.scrollTop;
  timeline.innerHTML =
    chat.messages.map(message).join('') ||
    empty(
      'Share the first work message',
      writable(l)
        ? 'Paste a message below or choose specific messages from a WhatsApp export.'
        : 'Work shared here will appear in this chat.',
      writable(l) ? button('import', 'Import messages') : '',
    );
  timeline.scrollTop = follow ? timeline.scrollHeight : top;
  if (follow)
    for (const img of timeline.querySelectorAll('img')) {
      img.onload = () => {
        if (
          !timeline.querySelector('.highlight') &&
          timeline.scrollHeight - timeline.scrollTop - timeline.clientHeight <=
            img.offsetHeight + 60
        )
          timeline.scrollTop = timeline.scrollHeight;
      };
    }
  if (keepComposer && $('#compose')) {
    composeAudience();
    return;
  }
  $('#write').innerHTML = writable(l)
    ? `<form id="compose">
    <div class="row"><select name="kind" aria-label="Message type">
      ${Object.entries(kinds)
        .filter(([k]) => k !== 'draft' || ['draft', 'owner'].includes(l.role))
        .map(([k, title]) => option(k, title, 'note'))
        .join('')}
    </select><button class="primary">Add note</button></div>
    <textarea name="body" required maxlength="5000" aria-label="Message"></textarea>
    <input type="file" name="file" aria-label="Work attachment" accept="image/png,image/jpeg,image/webp,application/pdf" hidden disabled>
    <small id="audience"></small>
    <div id="review-readers" class="row wrap" hidden>
      <small class="warn" role="status">The audience changed. Review the people listed above.</small>
      ${button('confirm-readers', 'Confirm audience')}
    </div>
    <div id="draft-status" hidden><small role="status"></small>
      <details id="draft-compare" hidden><summary>Compare saved version</summary><p></p></details>
      <div class="row wrap">${button('draft-keep', 'Keep my version')}${button('draft-use', 'Use saved version')}${button('draft-retry', 'Retry saving')}</div>
    </div></form>`
    : '<p>View only · Ask the account owner for permission to coordinate work.</p>';
  if (writable(l)) mode();
  timeline.scrollTop = timeline.scrollHeight;
}
function mode() {
  const form = $('#compose'),
    kind = form.elements.kind.value;
  form.elements.body.value =
    kind === 'draft' ? replies.items.get(chat.id)?.body || '' : buffers.get(bufferKey(kind)) || '';
  $('#draft-status').hidden = kind !== 'draft';
  form.querySelector('button.primary').disabled = false;
  if (kind !== 'shared') form.elements.file.value = '';
  form.elements.file.hidden = form.elements.file.disabled = kind !== 'shared' || !data.uploads;
  form.querySelector('button').textContent = {
    note: 'Add note',
    draft: 'Share for review',
    shared: 'Share with team',
  }[kind];
  form.elements.body.placeholder = {
    note: 'Leave context for your colleagues…',
    draft: 'Prepare a reply for the account owner…',
    shared: 'Paste the selected work message or add a caption…',
  }[kind];
  if (kind === 'draft') replies.paint(chat.id);
  composeAudience();
}
function composeAudience() {
  const form = $('#compose');
  const kind = form.elements.kind.value;
  const people = team(currentLine());
  const audience = people.map((p) => p.id).sort();
  const shown = JSON.stringify(audience);
  const key = bufferKey(kind);
  if (form.elements.body.value && !reviewedReaders.has(key)) {
    reviewedReaders.set(key, shown);
  }
  form.dataset.readers = shown;
  const reviewed = reviewedReaders.get(key);
  const changed = !!reviewed && reviewed !== shown;
  const readers = people.map((p) => p.name).join(', ');
  $('#audience').textContent =
    kind === 'draft'
      ? 'Shared replies will be visible to ' + readers + '. The owner sends manually in WhatsApp.'
      : 'Visible to ' + readers + '. Stays in Sela.';
  $('#review-readers').hidden = !changed;
  form.querySelector('button.primary').disabled =
    changed || (kind === 'draft' && !!replies.items.get(chat.id)?.conflict);
}
function focusItem(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ block: 'center' });
  el.classList.add('highlight');
  setTimeout(() => el.classList.remove('highlight'), 2200);
}
function pickPeople(l, current, exclude = '') {
  return editors(l)
    .filter((p) => p.id !== exclude)
    .map((p) => option(p.id, p.name + ' · ' + p.login, current))
    .join('');
}
function refsHtml(ids, preview = false) {
  return ids
    .map((id) => {
      const m = chat.messages.find((item) => item.id === id);
      if (!m) return '<small>Source unavailable</small>';
      const title = (m.filename || m.body).slice(0, 66);
      if (preview)
        return `<details class="source"><summary>${esc(title)}</summary>
        <small>${esc(nameOf(m.author))} · ${when(m.created)}</small>
        <p>${esc(m.body)}</p>${m.filename ? `<a href="/api/files/${m.id}" target="_blank" rel="noopener">Open file</a>` : ''}</details>`;
      return button('source', title, id, 'source');
    })
    .join('');
}
function handover(t) {
  const mine = t.recipient === data.me;
  const affected = chat.tasks.filter((k) => !k.done && k.assignee === t.sender);
  const awaiting = chat.messages.filter(
    (m) => m.kind === 'draft' && m.receipt !== 'sent manually',
  ).length;
  return `<section class="card" id="h-${t.id}"><b class="${t.status === 'pending' ? 'warn' : t.status === 'accepted' ? 'good' : ''}">Handover · ${esc(t.status)}</b><small>${esc(nameOf(t.sender))} → ${esc(nameOf(t.recipient))}</small>
    <p>${esc(t.note)}</p>${
      t.status === 'pending'
        ? `<small>${affected.length} open task${affected.length === 1 ? '' : 's'} will move. ${esc(nameOf(currentLine().owner))} keeps control of WhatsApp.</small>
      ${awaiting ? '<p>' + awaiting + ' shared ' + (awaiting === 1 ? 'reply still needs' : 'replies still need') + ' the account owner.</p>' : ''}
      ${affected.map((k) => '<p>' + esc(k.title) + ' · ' + when(k.deadline) + '</p>').join('')}
      <div class="row wrap">${
        mine
          ? button('accepted', 'Accept', t.id, 'primary') + button('declined', 'Decline', t.id)
          : t.sender === data.me
            ? button('cancelled', 'Cancel request', t.id)
            : ''
      }</div>`
        : ''
    }</section>`;
}
function workPanel() {
  const l = currentLine();
  const inbox = data.chats.find((item) => item.id === chat.id);
  const tools = ['favorite', 'pinned', 'archived']
    .map((setting) => {
      const labels = {
        favorite: ['Add favorite', 'Remove favorite'],
        pinned: ['Pin', 'Unpin'],
        archived: ['Archive', 'Move to inbox'],
      };
      return button('preference', labels[setting][inbox[setting] ? 1 : 0], setting);
    })
    .join('');
  const pending = chat.transfers.find((t) => t.status === 'pending');
  const sorted = [...chat.tasks].sort((a, b) => a.done - b.done || a.deadline - b.deadline);
  return `<div class="stack"><div class="row wrap inbox-tools">${tools}</div>
    <div><small>Responsible for follow-up</small><h2>${esc(nameOf(chat.owner))}</h2>
      <small>${esc(l.name)} · WhatsApp owner ${esc(nameOf(l.owner))}</small></div>
    <div class="row wrap">${button('activity', 'Activity')}${button('copy', 'Copy chat link', chat.id, 'compact-copy')}
      ${!pending && chat.owner === data.me ? button('handover', 'Hand over') : ''}</div>
    ${pending ? handover(pending) : ''}
    ${writable(l) ? button('import', 'Import from WhatsApp', '', 'import-link') : ''}
    ${writable(l) ? `<div class="row wrap">${button('task', '+ Task', '', 'primary')}${button('bundle', 'Group messages')}<small id="count">${selection.size} selected</small><div id="save-selected" ${selection.size ? '' : 'hidden'}>${button('evidence-save-selected', 'Save selected')}</div></div>` : ''}
    <h3>Tasks · ${sorted.filter((t) => !t.done).length} open</h3>
    ${
      sorted
        .map(
          (
            t,
          ) => `<article class="card" id="t-${t.id}"><b>${esc(t.title)}</b><small>${esc(nameOf(t.assignee))}</small>
      <small class="${!t.done && t.deadline < Date.now() / 1000 ? 'warn' : ''}">${t.done ? 'Done · due' : t.deadline < Date.now() / 1000 ? 'Overdue' : 'Due'} · ${when(t.deadline)}</small>
      ${refsHtml(t.refs)}<div class="row wrap">
      ${(t.assignee === data.me || l.owner === data.me) && writable(l) ? button('complete', t.done ? 'Reopen' : 'Mark done', t.id) : ''}
      ${!t.done && (t.assignee === data.me || l.owner === data.me) && writable(l) ? button('edit-task', 'Edit', t.id) : ''}
      ${button('copy-task', 'Copy link', t.id)}</div></article>`,
        )
        .join('') || '<small>No tasks yet.</small>'
    }
    <h3>Message groups</h3>
    ${chat.bundles.map((g) => `<article class="card" id="g-${g.id}"><b>${esc(g.name)}</b>${refsHtml(g.refs)}${writable(l) ? button('from-group', 'Create linked task', g.id) : ''}</article>`).join('') || '<small>Select messages to keep related evidence together.</small>'}
    ${chat.transfers
      .filter((t) => t.status !== 'pending')
      .map(handover)
      .join('')}
    </div>`;
}
let accountId = '',
  draftId = '',
  editTaskId = '';
function accounts() {
  const l = lineOf(accountId) || currentLine() || data.lines[0];
  accountId = l?.id || '';
  const header = l
    ? `<div class="stack"><label>Account<select id="manage">${data.lines.map((a) => option(a.id, a.name, l.id)).join('')}</select></label>
    <p>Owner · ${esc(nameOf(l.owner))}. Members can see all shared work on this account, including earlier items.</p>
    ${team(l)
      .map(
        (p) =>
          `<div class="row"><div><b>${esc(p.name)}</b><small>${esc(p.login)}</small></div><small>${roles[role(l, p.id)]}</small></div>`,
      )
      .join('')}
    ${
      l.owner === data.me
        ? `<form id="grant" class="card"><h3>Manage access</h3>
       <select name="employee" aria-label="Employee" required><option value="">Choose an employee</option>${data.people
         .filter((p) => p.id !== data.me && p.enabled)
         .map((p) => option(p.id, p.name + ' · ' + p.login))
         .join('')}</select>
       <select name="permission" aria-label="Permission" required>${Object.entries(roles)
         .filter(([k]) => k !== 'owner')
         .map(([k, v]) => option(k, v))
         .join('')}</select>
       <small>Coordinate allows sharing, notes and tasks. Prepare replies also allows drafts. Removing work access returns open work to you.</small>
       <button>Update access</button></form>`
        : ''
    }</div>`
    : '';
  return (
    (data.admin ? button('employees', 'Manage employees', '', 'employee-entry') : '') +
    header +
    `<form id="line" class="card"><h3>New private account space</h3>
    <p>Give your personal number a label. Only you can see this space until you add colleagues. No WhatsApp login or automatic sync.</p>
    <label>Account label<input name="name" required maxlength="100" placeholder="Sales · Jakarta"></label><button class="primary">Create space</button></form>`
  );
}
function draftReview() {
  const m = chat.messages.find((m) => m.id === draftId && m.kind === 'draft');
  if (!m || m.receipt === 'sent manually' || currentLine().owner !== data.me) return workPanel();
  return `<div class="stack"><h2>${esc(chat.name)} · ${chat.phone ? '+' + chat.phone : 'WhatsApp group'}</h2>
    <p>Use your own WhatsApp for ${esc(currentLine().name)}. Check your active number and the recipient before sending.</p>
    <div class="card"><small>Prepared by ${esc(nameOf(m.author))}</small><p>${esc(m.body)}</p>
    ${button('copy-draft', 'Copy reply', m.id)}</div>
    ${
      chat.phone
        ? `    <a href="https://wa.me/${chat.phone}" target="_blank" rel="noopener noreferrer">Open WhatsApp <svg aria-hidden="true" width="13" height="13" viewBox="0 0 16 16" stroke="currentColor" stroke-width="1.6" fill="none"><path d="M3 13 13 3M4 3h9v9"/></svg></a>
    <p>Paste and send there. Opening this link shares the recipient number with WhatsApp. The draft stays out of the link.</p>
`
        : `<p>Open the correct WhatsApp group manually. Check its name and members before you paste the reply.</p>`
    }
    <h3>Record the result in Sela</h3><small>Only confirm after sending. Sela cannot verify delivery.</small>
    ${button('sent', 'I sent this manually', m.id, 'primary')}${m.receipt ? '' : button('failed', 'Could not send', m.id)}</div>`;
}
function panel() {
  $('#app').classList.toggle('in-work', screen === 'work');
  $('#app').classList.toggle('in-evidence', screen === 'evidence');
  const title = {
    work: 'Chat work',
    accounts: 'Accounts & access',
    updates: 'Your updates',
    handovers: 'Handovers',
    evidence: 'Evidence',
    'save-evidence': 'Save to collection',
    employees: 'Employees & access',
    'new-chat': 'New work chat',
    handover: 'Hand over work',
    bundle: 'Group messages',
    task: 'Create task',
    'edit-task': 'Edit task',
    activity: 'Activity',
    review: 'Review reply',
    import: 'Import messages',
  };
  $('#panel-title').innerHTML =
    '<h2>' +
    title[screen] +
    '</h2>' +
    button(
      'close',
      screen === 'work'
        ? 'Back'
        : ['import', 'task', 'edit-task'].includes(screen)
          ? 'Cancel'
          : 'Done',
      '',
      screen === 'work' ? 'back-chat' : '',
    );
  if (screen === 'work' && queue.active && chat) {
    $('#panel-title').insertAdjacentHTML(
      'beforeend',
      button('return-tasks', 'Tasks', '', 'back-chat'),
    );
  }
  let body = '';
  if (screen === 'evidence') body = evidence.tabView();
  else if (screen === 'save-evidence') body = evidence.saveView();
  else if (['updates', 'handovers'].includes(screen)) body = daily.panel(screen);
  else if (screen === 'accounts') body = accounts();
  else if (screen === 'employees') body = employeeAdmin.render();
  else if (screen === 'new-chat') {
    body = `<form id="new"><label>Account<select name="line" required>${data.lines
      .filter(writable)
      .map((l) => option(l.id, l.name, scope || chat?.line))
      .join('')}</select></label>
     <label>Chat type<select name="chatType"><option value="contact">Contact</option><option value="group">WhatsApp group</option></select></label>
     <label><span id="contact-label">Contact name</span><input name="name" maxlength="100" required></label>
     <label>WhatsApp number with country code<input name="phone" type="tel" pattern="[1-9][0-9]{6,14}" placeholder="6281200000000" required></label>
     <p id="new-info"></p><button class="primary">Create work chat</button></form>`;
  } else if (!chat)
    body = empty(
      'Team workspace',
      'Open a shared chat to review grouped messages, tasks and handovers.',
      button('accounts', 'Manage accounts'),
    );
  else if (screen === 'import' && writable(currentLine()))
    body = '<form class="import-flow" autocomplete="off"></form>';
  else if (screen === 'review') body = draftReview();
  else if (screen === 'work') body = workPanel();
  else if (screen === 'activity') {
    body = `<div class="stack"><label>Employee<select id="activity"><option value="">Everyone</option>${data.people.map((p) => option(p.id, p.name)).join('')}</select></label>
      <small>Recent activity on ${esc(currentLine().name)}</small>
      ${data.activity
        .filter((e) => e.line === chat.line)
        .map(
          (e) =>
            `<div class="summary" data-actor="${e.actor}"><b>${esc(nameOf(e.actor))}</b><p>${esc(e.action)}</p><small>${when(e.created)}</small></div>`,
        )
        .join('')}</div>`;
  } else if (screen === 'handover') {
    const choices = pickPeople(currentLine(), '', data.me);
    body = choices
      ? `<form id="transfer"><label>Next teammate<select name="recipient" required><option value="">Choose a teammate</option>${choices}</select></label>
      <label>What needs to happen next?<textarea name="note" required maxlength="5000"></textarea></label>
      <p>You remain responsible until acceptance. Your open tasks in this chat will move with it.</p>
      <button class="primary">Request handover</button></form>`
      : empty(
          'No eligible teammates',
          'Ask the account owner to give a teammate permission to coordinate work.',
        );
  } else if (screen === 'bundle') {
    body = `<form id="group"><label>Group name<input name="name" required maxlength="100"></label><small>${groupRefs.length} messages</small>${refsHtml(groupRefs, true)}
      <button class="primary">Save group</button></form>`;
  } else if (screen === 'task' || screen === 'edit-task') {
    const task = screen === 'edit-task' ? chat.tasks.find((t) => t.id === editTaskId) : null;
    const refs = task ? task.refs : groupRefs;
    // The input represents wall time in Jakarta regardless of the device's zone.
    const instant = task ? task.deadline * 1000 : Date.now() + 3600000;
    const due = new Date(instant + 7 * 3600000).toISOString().slice(0, 16);
    body = `<form id="follow" data-id="${task?.id || ''}" data-version="${task?.version || ''}">
      <div class="task-context"><b>${esc(chat.name)}</b><small>${esc(currentLine().name)}</small></div>
      <div class="card" id="new-version" role="alert" hidden>
        <b>Someone updated this task.</b><p>Review the latest version before editing again.</p>
        ${button('review-task', 'Review latest', task?.id)}
      </div>
      <label>Task<textarea name="title" rows="2" required maxlength="100">${esc(task?.title || '')}</textarea></label>
      <label>Assignee<select name="assignee" required>${pickPeople(currentLine(), task?.assignee || chat.owner)}</select></label>
      <label>Due · WIB<input type="datetime-local" name="deadline" value="${due}" required></label>
      <small>Linked messages · ${refs.length}</small>${refsHtml(refs, true)}
      <button class="primary">${task ? 'Save changes' : 'Create task'}</button></form>`;
  }
  $('#panel').innerHTML = body;
  if (screen === 'evidence') evidence.paint();
  if ($('#new')) newInfo();
  if ($('.import-flow')) importPanel($('.import-flow'));
  if ($('#activity')) {
    $('#activity').value = activityFilter;
    filterActivity();
  }
}
function importPanel(form) {
  const cid = chat.id,
    account = currentLine(),
    people = team(account);
  SelaImport.mount(form, {
    uploads: data.uploads,
    chatName: chat.name,
    account: account.name + ' · ' + (chat.phone ? '+' + chat.phone : 'WhatsApp group'),
    audience: people.map((p) => p.name + ' (' + p.login + ')'),
    onShare: async (selection) => {
      if (busy || chat?.id !== cid || !form.isConnected)
        throw new Error('Check the active chat and try again.');
      busy = true;
      try {
        const result = await api(chatUrl() + '/imports', {
          ...selection,
          audience: people.map((p) => p.id),
        });
        route(cid);
        closePanel();
        await refresh();
        if (chat?.id !== cid) return;
        if (result.group) {
          show('work');
          focusItem('g-' + result.group);
        } else focusItem('m-' + result.ids.at(-1));
        notice(
          result.added +
            ' shared' +
            (result.skipped ? ' · ' + result.skipped + ' already in this chat' : ''),
        );
      } catch (err) {
        await refresh(true).catch(reset);
        if (!form.isConnected) notice(err.message);
        throw err;
      } finally {
        busy = false;
      }
    },
  });
}
function filterActivity() {
  activityFilter = $('#activity').value;
  for (const row of document.querySelectorAll('[data-actor]'))
    row.hidden = !!activityFilter && row.dataset.actor !== activityFilter;
}
function newInfo() {
  const fields = $('#new').elements;
  const group = fields.chatType.value === 'group';
  fields.phone.closest('label').hidden = fields.phone.disabled = group;
  $('#contact-label').textContent = group ? 'Group name' : 'Contact name';
  const l = lineOf(fields.line.value);
  $('#new-info').textContent = l
    ? (group ? 'This group has no direct send link. ' : '') +
      'Shared work will be visible to ' +
      team(l)
        .map((p) => p.name)
        .join(', ') +
      '.'
    : 'Choose an account first.';
}
function show(screenName) {
  if (screen === 'employees' && screenName !== screen) employeeAdmin.clear();
  screen = screenName;
  $('#app').classList.add('panel');
  panel();
  $('#panel').scrollTop = 0;
  ($('#panel form :is(input,select,textarea)') || $('#panel-title button'))?.focus({
    preventScroll: true,
  });
}
function closePanel() {
  employeeAdmin.clear();
  screen = 'work';
  $('#app').classList.remove('panel');
  panel();
}
async function submit(form) {
  const body = Object.fromEntries(new FormData(form));
  let result;
  switch (form.id) {
    case 'evidence-filter':
      evidence.filters = { ...body, page: 1 };
      evidence.result = null;
      await evidence.load();
      return;
    case 'edit-collection':
      await evidence.submitCollection(body);
      return;
    case 'remove-collection':
      await evidence.deleteCollection();
      return;
    case 'save-to-collection':
      await evidence.save(body);
      return;
    case 'activate-employee':
      if (body.password !== body.repeat) throw new Error('The passphrases do not match.');
      await api('/api/activate', { code: body.code.trim(), password: body.password });
      activationMode(false);
      notice('Passphrase set. Sign in with your employee login.');
      return;
    case 'invite-employee':
      await employeeAdmin.mutate('invite', body, body.name);
      return;
    case 'reset-employee': {
      const target = employeeAdmin.resetTarget;
      await employeeAdmin.mutate('employee', { employee: target.id, action: 'code' }, target.name);
      return;
    }
    case 'offboard':
      await employeeAdmin.mutate('employee', {
        employee: employeeAdmin.confirmation.id,
        action: 'disable',
      });
      notice('Employee offboarded.');
      return;
    case 'credentials':
      await api('/api/login', body);
      form.reset();
      break;
    case 'line':
      result = await api('/api/lines', body);
      scope = accountId = result.id;
      route();
      screen = 'accounts';
      break;
    case 'grant':
      await api('/api/lines/' + accountId + '/access', body);
      break;
    case 'new':
      result = await api('/api/lines/' + body.line + '/chats', {
        name: body.name,
        phone: body.chatType === 'group' ? null : body.phone,
      });
      route(result.id);
      queue.switchView(false);
      filter = 'all';
      scope = '';
      $('#search').value = '';
      closePanel();
      break;
    case 'compose': {
      const cid = chat.id;
      const displayed = form.dataset.readers;
      if (!$('#review-readers').hidden) throw new Error('Confirm the audience before sharing.');
      body.audience = JSON.parse(displayed);
      const file = body.file;
      delete body.file;
      if (file?.size) {
        if (file.size > 3 * 1024 ** 2) throw new Error('Choose a file up to 3 MB.');
        body.filename = file.name;
        body.file = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onerror = () => reject(new Error('Could not read this file.'));
          reader.onload = () => resolve(reader.result.split(',')[1]);
          reader.readAsDataURL(file);
        });
      }
      if (!form.isConnected || chat?.id !== cid || form.dataset.readers !== displayed)
        throw new Error('Reopen the original chat before sharing.');
      form.dataset.nonce ||= nonce();
      const key = bufferKey(body.kind);
      if (body.kind === 'draft') {
        form.elements.body.readOnly = true;
        try {
          body.buffer_version = await replies.flush(cid);
          if (!form.isConnected || chat?.id !== cid)
            throw new Error('Reopen the original chat before sharing.');
          await api(chatUrl() + '/messages', { ...body, nonce: form.dataset.nonce });
          reviewedReaders.delete(key);
        } finally {
          form.elements.body.readOnly = false;
        }
        break;
      }
      await api(chatUrl() + '/messages', { ...body, nonce: form.dataset.nonce });
      if (buffers.get(key) === body.body) buffers.delete(key);
      reviewedReaders.delete(key);
      break;
    }
    case 'follow':
      body.deadline = Date.parse(body.deadline + ':00+07:00') / 1000;
      if (form.dataset.id) {
        await api('/api/tasks/' + form.dataset.id + '/edit', {
          ...body,
          version: Number(form.dataset.version),
        });
        route(chat.id, form.dataset.id);
        notice('Task updated.');
      } else {
        result = await api(chatUrl() + '/tasks', { ...body, refs: groupRefs });
        selection.clear();
        route(chat.id);
      }
      screen = 'work';
      break;
    case 'group':
      await api(chatUrl() + '/groups', { ...body, refs: groupRefs });
      selection.clear();
      screen = 'work';
      break;
    case 'transfer':
      await api(chatUrl() + '/transfers', body);
      screen = 'work';
      break;
    default:
      return;
  }
  await refresh();
}
async function act(key, id) {
  if (key === 'confirm-readers') {
    const form = $('#compose');
    reviewedReaders.set(bufferKey(form.elements.kind.value), form.dataset.readers);
    composeAudience();
    $('#compose textarea').focus();
    return;
  }
  if (key === 'evidence' || key.startsWith('evidence-')) {
    await evidence.act(key, id);
    return;
  }
  if (['draft-keep', 'draft-use', 'draft-retry'].includes(key)) {
    if (key === 'draft-retry') await replies.flush(chat.id);
    else await replies.choose(chat.id, key === 'draft-keep');
    return;
  }
  if (key === 'preference') {
    const entry = data.chats.find((item) => item.id === chat.id);
    await api(chatUrl() + '/preferences', { setting: id, enabled: !entry[id] });
    await refresh();
    return;
  }
  if (key === 'updates' || key === 'handovers') {
    await daily.open(key);
    return;
  }
  if (key === 'handover-view') {
    daily.handoverView = id;
    panel();
    $('[data-act=handover-view][aria-pressed=true]').focus();
    return;
  }
  if (['dismiss-update', 'read-all-updates', 'open-update'].includes(key)) {
    const action = {
      'dismiss-update': 'dismiss',
      'read-all-updates': 'read-all',
      'open-update': 'read',
    }[key];
    const item = daily.lists.updates.find((item) => String(item.id) === id);
    if (action !== 'read-all' && !item) throw new Error('This update is no longer available.');
    await api('/api/updates/state', action === 'read-all' ? { action } : { action, id: item.id });
    if (key !== 'open-update') {
      await refresh();
      if (await daily.load('updates')) panel();
      return;
    }
    const type = item.kind.startsWith('handover')
      ? 'handover'
      : item.kind.startsWith('task')
        ? 'task'
        : 'message';
    return act('match', item.chat + '/' + type + '/' + item.target);
  }
  if (key === 'open-handover') {
    const [cid, target] = id.split('/');
    return act('match', cid + '/handover/' + target);
  }
  if (key === 'show-activation' || key === 'hide-activation') {
    activationMode(key === 'show-activation');
    return;
  }
  if (key === 'employees') {
    await employeeAdmin.open();
    return;
  }
  if (key === 'copy-employee-code') {
    await navigator.clipboard.writeText(employeeAdmin.code.code);
    notice('One-time code copied.');
    return;
  }
  if (key === 'hide-employee-code' || key === 'cancel-offboard') {
    employeeAdmin.code = employeeAdmin.confirmation = employeeAdmin.resetTarget = null;
    panel();
    $('#invite-employee input').focus();
    return;
  }
  if (key === 'employee-code' || key === 'review-offboard' || key === 'employee-sign-out') {
    const employee = employeeAdmin.directory.employees.find((p) => p.id === id);
    if (!employee) return;
    if (key === 'employee-code' && employee.enabled) {
      employeeAdmin.confirmation = employeeAdmin.code = null;
      employeeAdmin.resetTarget = employee;
      panel();
      $('#reset-employee [data-act=cancel-offboard]').focus();
    } else if (key === 'review-offboard') {
      employeeAdmin.resetTarget = employeeAdmin.code = null;
      employeeAdmin.confirmation = employee;
      panel();
      $('#offboard [data-act=cancel-offboard]').focus();
    } else {
      await employeeAdmin.mutate(
        'employee',
        {
          employee: id,
          action: key === 'employee-code' ? 'code' : 'sign-out',
        },
        employee.name,
      );
      if (key === 'employee-sign-out') notice('All sessions were signed out.');
    }
    return;
  }
  if (key === 'logout') {
    await api('/api/logout', {});
    route();
    reset();
    return;
  }
  if (key === 'show-chats' || key === 'show-tasks') {
    queue.switchView(key === 'show-tasks');
    sidebar();
    return;
  }
  if (key === 'queue-prev' || key === 'queue-next' || key === 'queue-retry') {
    if (key !== 'queue-retry') queue.page += key === 'queue-next' ? 1 : -1;
    $('#chats').scrollTop = 0;
    sidebar();
    return;
  }
  if (key === 'open-task') {
    const [cid, tid] = id.split('/');
    queue.selected = tid;
    route(cid, tid);
    closePanel();
    await refresh();
    return;
  }
  if (key === 'return-tasks') {
    route();
    closePanel();
    await refresh();
    return;
  }
  if (key === 'edit-task') {
    editTaskId = id;
    show(key);
    return;
  }
  if (key === 'review-task') {
    route(chat.id, id);
    show('work');
    await refresh();
    return;
  }
  if (['all', 'mine', 'incoming'].includes(key)) {
    filter = key;
    sidebar();
    return;
  }
  if (key === 'match') {
    const [cid, kind, target] = id.split('/');
    route(cid, kind === 'task' ? target : '');
    closePanel();
    await refresh();
    if (chat?.id !== cid || kind === 'task') return;
    if (kind !== 'message') show('work');
    focusItem(kind[0] + '-' + target);
    return;
  }
  if (key === 'chat' || key === 'back') {
    evidence.returnTo = null;
    activityFilter = '';
    route(key === 'chat' ? id : '');
    closePanel();
    return refresh();
  }
  if (key === 'close') {
    if (screen === 'save-evidence') {
      await evidence.closeSave();
      return;
    }
    if (screen === 'employees') {
      show('accounts');
      return;
    }
    if (screen === 'edit-task') {
      show('work');
      focusItem('t-' + editTaskId);
      return;
    }
    if (screen === 'work' && chat) route(chat.id);
    closePanel();
    return;
  }
  if (['accounts', 'new-chat', 'work', 'activity', 'handover', 'import'].includes(key)) {
    if (key === 'accounts') accountId = scope || chat?.line || '';
    show(key);
    return;
  }
  if (['task', 'bundle', 'from-group'].includes(key)) {
    groupRefs = key === 'from-group' ? chat.bundles.find((g) => g.id === id).refs : [...selection];
    if (groupRefs.length > 60) {
      notice('Select at most 60 messages at a time.');
      return;
    }
    if (key === 'bundle' && !groupRefs.length) {
      closePanel();
      notice('Select the messages to group first.');
      return;
    }
    show(key === 'bundle' ? 'bundle' : 'task');
    return;
  }
  if (key === 'source') {
    route(chat.id);
    closePanel();
    focusItem('m-' + id);
    return;
  }
  if (key === 'review-draft') {
    draftId = id;
    show('review');
    return;
  }
  if (key.startsWith('copy')) {
    const draft = key === 'copy-draft';
    const value = draft
      ? chat.messages.find((m) => m.id === id).body
      : location.origin + '/#chat/' + chat.id + (key === 'copy-task' ? '/task/' + id : '');
    await navigator.clipboard.writeText(value);
    notice(
      draft
        ? 'Reply copied. Check the active number in WhatsApp.'
        : 'Link copied. Access is required.',
    );
    return;
  }
  if (key === 'complete') {
    const t = chat.tasks.find((t) => t.id === id);
    await api('/api/tasks/' + id, { version: t.version, done: !t.done });
  } else if (['accepted', 'declined', 'cancelled'].includes(key)) {
    await api('/api/transfers/' + id, { outcome: key });
  } else if (['sent', 'failed'].includes(key)) {
    await api('/api/drafts/' + id + '/confirm', {
      result: key === 'sent' ? 'sent manually' : 'failed',
      previous: chat.messages.find((m) => m.id === id).receipt,
    });
    closePanel();
  } else return;
  await refresh();
}
let busy = false;
async function run(fn) {
  if (busy) return;
  busy = true;
  try {
    await fn();
  } catch (e) {
    notice(e.message);
    if (data) await refresh(true).catch(() => {});
  } finally {
    busy = false;
  }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (b) run(() => act(b.dataset.act, b.dataset.id));
});
document.addEventListener('submit', (e) => {
  e.preventDefault();
  run(() => submit(e.target));
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'search') {
    queue.page = 1;
    $('#chats').scrollTop = 0;
    sidebar();
  }
  if (e.target.form?.id === 'compose') {
    const { form } = e.target;
    const kind = form.elements.kind.value;
    const key = bufferKey(kind);
    delete form.dataset.nonce;
    if (['body', 'file'].includes(e.target.name) && !reviewedReaders.has(key))
      reviewedReaders.set(key, form.dataset.readers);
    if (e.target.name === 'body') {
      if (kind === 'draft') replies.change(chat.id, e.target.value);
      else buffers.set(bufferKey(kind), e.target.value);
    }
  }
});
document.addEventListener('change', (e) => {
  const el = e.target;
  if (['accounts', 'task-owner', 'task-period'].includes(el.id)) {
    if (el.id === 'accounts') scope = el.value;
    queue.page = 1;
    $('#chats').scrollTop = 0;
    sidebar();
  }
  if (el.id === 'chat-view') {
    filter = el.value;
    $('#chats').scrollTop = 0;
    sidebar();
  }
  if (el.id === 'manage') {
    accountId = el.value;
    panel();
  }
  if (el.id === 'activity') filterActivity();
  if (el.form?.id === 'compose' && el.name === 'kind') mode();
  if (el.form?.id === 'new' && (el.name === 'line' || el.name === 'chatType')) newInfo();
  if (el.id === 'evidence-collection') run(() => evidence.choose(el.value));
  if (el.form?.id === 'edit-collection' && el.name === 'rule_line')
    $('#collection-rule-fields').hidden = !el.value;
  if (el.form?.id === 'save-to-collection' && el.name === 'collection') {
    $('#save-collection-name').hidden = !!el.value;
    el.form.elements.name.required = !el.value;
  }
  if (el.name === 'employee') el.form.elements.permission.value = role(lineOf(accountId), el.value);
  if (el.dataset.message) {
    if (el.checked) selection.add(el.dataset.message);
    else selection.delete(el.dataset.message);
    if ($('#count')) $('#count').textContent = selection.size + ' selected';
    if ($('#save-selected')) $('#save-selected').hidden = !selection.size;
    if (!$('#count') && screen === 'work') panel();
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && data && !busy && e.target.type !== 'search') closePanel();
});
window.addEventListener('hashchange', () =>
  run(() => {
    screen = 'work';
    return refresh();
  }),
);
async function poll() {
  if (!busy && data && !document.hidden) {
    try {
      await refresh(true);
      if (!data) return;
      if (screen === 'evidence') await evidence.refresh();
      if (screen === 'work') await daily.seen();
      for (const [id, draft] of replies.items) {
        if (draft.error && !draft.conflict) replies.flush(id).catch(() => {});
      }
    } catch (e) {
      if (!data) notice('Sign in again to open your workspace.');
      else $('#connection').hidden = false;
    }
  }
}
setInterval(poll, 5000);
window.addEventListener('focus', poll);
refresh().catch((e) => {
  reset();
  if (!e.message.startsWith('Sign in')) notice(e.message);
});
