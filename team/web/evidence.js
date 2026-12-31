'use strict';

function evidenceFilters() {
  return { line: '', day: '', kind: 'all', term: '', page: 1 };
}

const evidence = {
  reset() {
    this.tab = 'browse';
    this.id = '';
    this.filters = evidenceFilters();
    this.collections = [];
    this.result = null;
    this.editor = '';
    this.removal = null;
    this.saving = null;
    this.returnTo = null;
    this.scroll = 0;
    this.request = (this.request || 0) + 1;
  },
  async choose(id) {
    this.id = id;
    this.result = null;
    this.filters = evidenceFilters();
    panel();
    this.load();
  },
  async act(key, id) {
    switch (key) {
      case 'evidence':
        await this.open();
        break;
      case 'evidence-tab':
        this.tab = id;
        this.filters = evidenceFilters();
        this.result = null;
        panel();
        $('[data-act=evidence-tab][aria-pressed=true]').focus();
        this.load();
        break;
      case 'evidence-create':
        this.editor = 'new';
        show('evidence');
        break;
      case 'evidence-edit':
        this.editor = id;
        show('evidence');
        break;
      case 'evidence-delete':
        this.removal = this.collections.find((c) => c.id === id);
        show('evidence');
        break;
      case 'evidence-cancel-edit':
        await this.open();
        break;
      case 'evidence-page':
        this.filters.page = Number(id);
        await this.load();
        $('#evidence-results')?.scrollIntoView({ block: 'start' });
        break;
      case 'evidence-source': {
        const [cid, message] = id.split('/');
        this.returnTo = { message, scroll: $('#panel').scrollTop };
        await act('match', cid + '/message/' + message);
        const source = document.getElementById('m-' + message);
        if (source) {
          source.tabIndex = -1;
          source.focus({ preventScroll: true });
        }
        break;
      }
      case 'evidence-return': {
        const position = this.returnTo;
        this.returnTo = null;
        if (chat) thread(true);
        await this.open({ wait: true });
        const source = position && document.getElementById('evidence-' + position.message);
        if (source) {
          $('#panel').scrollTop = position.scroll;
          source.querySelector('[data-act=evidence-source]').focus({ preventScroll: true });
        }
        break;
      }
      case 'evidence-save':
        await this.beginSave([id], 'evidence');
        break;
      case 'evidence-save-selected':
        await this.beginSave([...selection], 'chat');
        break;
      case 'evidence-cancel-save':
        await this.closeSave();
        break;
      case 'evidence-remove':
        await api('/api/collections/' + this.id + '/remove', { message: id });
        await this.load();
        notice('Removed from the collection. Automatic matches can still appear.');
        break;
    }
  },
  async submitCollection(fields) {
    if (fields.rule_line === 'unavailable') {
      throw new Error('Choose an available account or turn off automatic matching.');
    }
    fields.rule_line ||= null;
    if (!fields.rule_line) {
      fields.rule_kind = 'all';
      fields.rule_term = '';
    }
    const collection = this.collections.find((c) => c.id === this.editor);
    if (collection) {
      await api('/api/collections/' + collection.id + '/edit', {
        ...fields,
        version: collection.version,
      });
      this.id = collection.id;
    } else {
      const created = await api('/api/collections', fields);
      this.id = created.id;
    }
    this.filters = evidenceFilters();
    await this.open();
  },
  async deleteCollection() {
    const removal = this.removal;
    await api('/api/collections/' + removal.id + '/delete', { version: removal.version });
    this.id = '';
    await this.open();
    notice('Collection deleted.');
  },
  async directory() {
    const employee = data.me;
    const collections = await api('/api/collections');
    if (employee !== data?.me) return false;
    if (JSON.stringify(collections) === JSON.stringify(this.collections)) return false;
    this.collections = collections;
    if (!this.collections.some((c) => c.id === this.id)) this.id = '';
    return true;
  },
  async open({ wait = false } = {}) {
    this.result = null;
    this.editor = '';
    this.removal = null;
    await this.directory();
    show('evidence');
    const loading = this.load();
    if (wait) await loading;
  },
  async refresh(accessChanged = false) {
    if (screen !== 'evidence' || this.editor || this.removal) return;
    if (accessChanged) {
      if (this.filters.line && !lineOf(this.filters.line)) this.filters.line = '';
      this.result = null;
      this.request++;
      panel();
    }
    if (!this.editor && !this.removal && (await this.directory()) && screen === 'evidence') panel();
    if (screen === 'evidence' && !this.editor && !this.removal) await this.load();
  },
  async load() {
    const results = $('#evidence-results');
    if (!results) return;
    const request = ++this.request;
    if (!this.result) results.textContent = 'Loading evidence…';
    results.setAttribute('aria-busy', 'true');
    const employee = data.me;
    try {
      const next = await api('/api/evidence/query', {
        ...this.filters,
        line: this.filters.line || null,
        day: this.filters.day || null,
        collection: this.tab === 'collections' ? this.id : null,
      });
      if (this.request !== request || employee !== data?.me || !results.isConnected) return;
      this.filters.page = next.page;
      if (JSON.stringify(next) !== JSON.stringify(this.result) || !results.hasChildNodes()) {
        this.result = next;
        this.paint();
      }
    } catch (error) {
      if (this.request === request && results.isConnected) {
        this.result = null;
        results.textContent = error.message;
      }
    } finally {
      if (request === this.request) results.removeAttribute('aria-busy');
    }
  },
  tabView() {
    const collection = this.collections.find((c) => c.id === this.id);
    const tabs = `<div class="tabs" role="group" aria-label="Evidence view">
      <button data-act="evidence-tab" data-id="browse" aria-pressed="${this.tab === 'browse'}">Browse</button>
      <button data-act="evidence-tab" data-id="collections" aria-pressed="${this.tab === 'collections'}">My collections</button>
    </div>`;
    if (this.editor || this.removal) return this.editView();
    const directory =
      this.tab === 'collections'
        ? `<div class="stack">
          <div class="evidence-select"><select id="evidence-collection" aria-label="Collection">
            ${option('', 'Choose a collection', this.id)}
            ${this.collections.map((c) => option(c.id, c.name, this.id)).join('')}
          </select>${button('evidence-create', 'New collection')}</div>
          ${
            collection
              ? `<div class="row wrap">
            ${button('evidence-edit', 'Edit collection', collection.id)}
            ${button('evidence-delete', 'Delete collection', collection.id, 'danger')}
          </div>${this.ruleSummary(collection)}`
              : '<p>Save evidence from multiple chats in a collection only you can see.</p>'
          }
        </div>`
        : '';
    if (this.tab === 'collections' && !collection)
      return `<div class="stack">${tabs}${directory}</div>`;
    return `<div id="evidence-view" class="stack">
      ${tabs}${directory}
      <form id="evidence-filter">
        <label for="evidence-term">Search evidence</label>
        <div class="evidence-search">
          <input id="evidence-term" name="term" type="search" value="${esc(this.filters.term)}"
            maxlength="100" placeholder="Order, sender, file or chat">
          <button class="primary">Search</button>
        </div>
        <details id="evidence-options" ${this.filters.line || this.filters.day || this.filters.kind !== 'all' ? 'open' : ''}>
          <summary>Filters</summary>
          <div class="evidence-select">
            <label>Account<select name="line">${option('', 'All accounts', this.filters.line)}${data.lines.map((l) => option(l.id, l.name, this.filters.line)).join('')}</select></label>
            <label>Type<select name="kind">${this.kinds(this.filters.kind, true)}</select></label>
            <label>Shared on · WIB<input name="day" type="date" value="${esc(this.filters.day)}"></label>
          </div>
        </details>
      </form>
      <div id="evidence-results" aria-label="Evidence results"></div>
    </div>`;
  },
  kinds(current, includeMessages = false) {
    const kinds = [
      ['all', 'All evidence'],
      ['images', 'Images'],
      ['documents', 'PDFs'],
    ];
    if (includeMessages) kinds.push(['messages', 'Text messages']);
    return kinds.map(([key, label]) => option(key, label, current)).join('');
  },
  ruleSummary(collection) {
    if (!collection.rule_line) return '';
    const line = lineOf(collection.rule_line);
    if (!line) return '<small>Automatic rule paused. Its account is unavailable.</small>';
    const term = collection.rule_term;
    const kind = { all: 'all evidence', images: 'images', documents: 'PDFs' }[collection.rule_kind];
    return `<small>Automatically adds ${kind} from ${esc(line.name)}${term ? ' matching “' + esc(term) + '”' : ''}.</small>`;
  },
  editView() {
    if (this.removal)
      return `<form id="remove-collection" class="card">
      <h3>Delete ${esc(this.removal.name)}?</h3>
      <p>The original messages and files will still be available in their chats.</p>
      <div class="row wrap">${button('evidence-cancel-edit', 'Cancel')}<button class="danger">Delete collection</button></div>
    </form>`;
    const entry = this.collections.find((c) => c.id === this.editor);
    const ruleLine = entry?.rule_line
      ? lineOf(entry.rule_line)
        ? entry.rule_line
        : 'unavailable'
      : '';
    return `<form id="edit-collection" class="card">
      <h3>${entry ? 'Edit collection' : 'New collection'}</h3>
      <label>Name<input name="name" required maxlength="80" value="${esc(entry?.name || '')}"></label>
      <label>Automatic matching<select name="rule_line">
        ${option('', 'Off', ruleLine)}
        ${ruleLine === 'unavailable' ? option('unavailable', 'Account unavailable', ruleLine) : ''}
        ${data.lines.map((l) => option(l.id, l.name, ruleLine)).join('')}
      </select></label>
      <div id="collection-rule-fields" class="stack" ${!ruleLine ? 'hidden' : ''}>
        <label>Match this text<input name="rule_term" maxlength="100" value="${esc(entry?.rule_term || '')}" placeholder="Optional order, sender or filename"></label>
        <label>Evidence type<select name="rule_kind">${this.kinds(entry?.rule_kind || 'all')}</select></label>
      </div>
      <p>You can also add messages yourself from any chat you can read.</p>
      <div class="row wrap">${button('evidence-cancel-edit', 'Cancel')}<button class="primary">${entry ? 'Save changes' : 'Create collection'}</button></div>
    </form>`;
  },
  paint() {
    const target = $('#evidence-results');
    if (!target || !this.result) return;
    const { total, page, pages, items } = this.result;
    if (!items.length) {
      const advice =
        this.tab === 'collections'
          ? 'Change the filters or save messages to this collection.'
          : 'Try a different search or change the filters.';
      target.innerHTML = '<div class="empty"><h2>No evidence found</h2><p>' + advice + '</p></div>';
      return;
    }
    let day = '';
    target.innerHTML =
      `<p class="evidence-count">${total} ${total === 1 ? 'result' : 'results'}</p>` +
      items
        .map((item) => {
          const heading =
            day === item.day ? '' : `<h3 class="evidence-day">${esc(evidenceDay(item.day))}</h3>`;
          day = item.day;
          return heading + this.card(item);
        })
        .join('') +
      (pages > 1
        ? `<div class="queue-pages">
        ${page > 1 ? button('evidence-page', 'Previous', String(page - 1)) : '<span></span>'}
        <small>Page ${page} of ${pages}</small>
        ${page < pages ? button('evidence-page', 'Next', String(page + 1)) : '<span></span>'}
      </div>`
        : '');
  },
  card(item) {
    const file = item.filename
      ? `<a class="evidence-file" href="/api/files/${item.id}" target="_blank" rel="noopener noreferrer">
          ${
            item.mime.startsWith('image/')
              ? `<img loading="lazy" src="/api/files/${item.id}/thumbnail" alt="">
          <small data-preview-fallback hidden>Preview unavailable</small>`
              : '<b class="pdf-label">PDF</b>'
          }
          <b>${esc(item.filename)}</b>
        </a>`
      : '';
    return `<article class="evidence-card card" id="evidence-${item.id}">
      <div class="evidence-location"><b>${esc(item.name)}</b> <small>${esc(item.account)}</small></div>
      <small>${esc(item.sender || kinds[item.kind])} · ${when(item.created)}</small>
      ${file}
      <p>${esc(item.excerpt)}</p>
      ${item.matched ? '<small>Matched your rule</small>' : ''}
      <div class="row wrap">
        ${button('evidence-source', 'Open chat', item.chat + '/' + item.id)}
        ${item.saved ? button('evidence-remove', 'Remove saved item', item.id) : button('evidence-save', 'Save', item.id)}
      </div>
    </article>`;
  },
  async beginSave(messages, origin) {
    if (!messages.length) throw new Error('Select messages to save first.');
    if (messages.length > 60) throw new Error('Select at most 60 messages at a time.');
    await this.directory();
    this.saving = { messages, origin };
    show('save-evidence');
  },
  saveView() {
    const state = this.saving;
    return `<form id="save-to-collection" class="card">
      <h3>Save ${state.messages.length === 1 ? 'one message' : state.messages.length + ' messages'}</h3>
      ${
        this.collections.length
          ? `<label>Collection<select name="collection">
        ${option('', 'Create a collection', '')}
        ${this.collections.map((c) => option(c.id, c.name)).join('')}
        </select></label>`
          : ''
      }
      <label id="save-collection-name">New collection name<input name="name" required maxlength="80"></label>
      <p>Saved items link to the original messages.</p>
      <div class="row wrap">${button('evidence-cancel-save', 'Cancel')}<button class="primary">Save evidence</button></div>
    </form>`;
  },
  async save(fields) {
    const saved = await api('/api/evidence/save', {
      collection: fields.collection || null,
      name: fields.collection ? null : fields.name,
      messages: this.saving.messages,
    });
    const fromChat = this.saving.origin === 'chat';
    if (fromChat) selection.clear();
    await this.closeSave();
    notice(saved.added ? 'Saved to ' + saved.name + '.' : 'Already saved in ' + saved.name + '.');
  },
  async closeSave() {
    const fromChat = this.saving.origin === 'chat';
    this.saving = null;
    if (fromChat) {
      show('work');
      thread(true);
    } else await this.open();
  },
};
evidence.reset();

function evidenceDay(day) {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(day + 'T00:00:00Z'));
}

document.addEventListener(
  'error',
  (event) => {
    if (!event.target.matches?.('.evidence-file img')) return;
    event.target.hidden = true;
    event.target.nextElementSibling.hidden = false;
  },
  true,
);
