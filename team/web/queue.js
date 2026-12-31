'use strict';

// The queue shares the account filter with Chats. Its search and paging stay separate.
const queue = {
  active: false,
  page: 1,
  chatQuery: '',
  taskQuery: '',
  selected: '',
  reset() {
    Object.assign(this, { active: false, page: 1, chatQuery: '', taskQuery: '', selected: '' });
    $('#task-owner').value = 'mine';
    $('#task-period').value = 'open';
    $('#queue-count').textContent = '';
    $('#chats').removeAttribute('aria-busy');
  },
  switchView(active) {
    if (this.active === active) return;
    if (active) this.chatQuery = $('#search').value;
    else this.taskQuery = $('#search').value;
    this.active = active;
    $('#search').value = active ? this.taskQuery : this.chatQuery;
    $('#chats').replaceChildren();
    $('#chats').scrollTop = 0;
  },
  controls(inbox) {
    const mine = inbox.reduce((n, c) => n + c.my_tasks, 0);
    const overdue = inbox.reduce((n, c) => n + c.my_overdue, 0);
    $('[data-act=show-tasks]').setAttribute('aria-pressed', String(this.active));
    $('[data-act=show-chats]').setAttribute('aria-pressed', String(!this.active));
    $('#queue-count').textContent = overdue ? overdue + ' overdue' : mine ? mine + ' open' : '';
    $('#queue-count').classList.toggle('due', overdue > 0);
    $('#queue-count').title = 'Your tasks in the selected accounts';
    $('#task-filters').hidden = !this.active;
    $('.inbox-shortcuts').hidden = this.active;
    $('#inbox-views').hidden = this.active;
    const search = $('#search');
    search.placeholder = this.active
      ? 'Search tasks, people or files'
      : 'Search chats, tasks and files';
    search.setAttribute('aria-label', search.placeholder);
  },
  async load(revision, line, term) {
    const list = $('#chats');
    const top = list.scrollTop;
    list.setAttribute('aria-busy', 'true');
    try {
      const result = await api('/api/tasks/query', {
        line: line || null,
        mine: $('#task-owner').value === 'mine',
        view: $('#task-period').value,
        query: term,
        page: this.page,
      });
      if (revision !== searchRevision) return;
      this.page = result.page;
      const pagebar =
        result.pages > 1
          ? `<div class="queue-pages">${this.page > 1 ? button('queue-prev', 'Previous') : '<span></span>'}
        <small>${this.page} / ${result.pages}</small>
        ${this.page < result.pages ? button('queue-next', 'Next') : '<span></span>'}</div>`
          : '';
      list.innerHTML = result.total
        ? `<div class="queue-summary"><small>${result.total} ${result.total === 1 ? 'task' : 'tasks'}</small><small>${$('#task-period').value === 'done' ? 'Latest deadline first' : 'Earliest deadline first'}</small></div>` +
          result.items
            .map(
              (t) => `<button class="queue-row ${t.id === this.selected ? 'selected' : ''}"
            data-act="open-task" data-id="${t.chat}/${t.id}" aria-current="${t.id === this.selected}">
          <small class="${t.overdue ? 'warn' : t.done ? 'good' : ''}">${t.done ? 'Done · due' : t.overdue ? 'Overdue' : 'Due'} · ${when(t.deadline)}</small>
          <b>${esc(t.title)}</b>
          <span>${esc(t.contact)} · ${esc(t.account)}</span>
          <small>${esc(t.employee)}${t.sources ? ' · ' + t.sources + ' linked message' + (t.sources === 1 ? '' : 's') : ''}</small>
        </button>`,
            )
            .join('') +
          pagebar
        : `<div class="empty"><h2>No matching tasks</h2><p>Try another filter or open a chat to create a task.</p>${button('show-chats', 'Browse chats')}</div>`;
      list.scrollTop = top;
    } catch (error) {
      if (revision === searchRevision) {
        list.innerHTML = `<div class="empty"><p>${esc(error.message)}</p>${button('queue-retry', 'Retry')}</div>`;
      }
    } finally {
      if (revision === searchRevision) list.removeAttribute('aria-busy');
    }
  },
};
