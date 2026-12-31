'use strict';

const employeeAdmin = {
  directory: null,
  code: null,
  confirmation: null,
  resetTarget: null,
  clear() {
    this.directory = this.code = this.confirmation = this.resetTarget = null;
  },
  async open() {
    this.clear();
    await this.refresh();
    show('employees');
  },
  async refresh() {
    this.directory = await api('/api/admin');
  },
  render() {
    const { employees, events } = this.directory;
    const names = new Map(employees.map((p) => [p.id, p.name]));
    const employeeName = (id) => names.get(id) || 'Former employee';
    const code = this.code
      ? `<div class="card enrollment-code">
          <h3>One-time code for ${esc(this.code.name)}</h3>
          <p>Give this code and the employee login to the employee privately. They can choose Use an invite or reset code from the sign-in page. It expires ${when(this.code.expires)}.</p>
          <label>Code<input id="issued-code" readonly value="${esc(this.code.code)}"></label>
          <div class="row wrap">${button('copy-employee-code', 'Copy code')}${button('hide-employee-code', 'Done')}</div>
        </div>`
      : '';
    const confirmation = this.confirmation
      ? `<form class="card" id="offboard">
          <h3>Offboard ${esc(this.confirmation.name)}?</h3>
          <p>This permanently disables their login, signs them out and removes their space grants. It also freezes spaces they own. Review open work in those spaces first.</p>
          <div class="row wrap">${button('cancel-offboard', 'Cancel')}<button class="danger" type="submit">Offboard employee</button></div>
        </form>`
      : '';
    const reset = this.resetTarget
      ? `<form class="card" id="reset-employee">
          <h3>Reset ${esc(this.resetTarget.name)}’s passphrase?</h3>
          <p>This signs them out of every device. They’ll need the one-time code to sign in again.</p>
          <div class="row wrap">${button('cancel-offboard', 'Cancel')}<button class="danger" type="submit">Issue reset code</button></div>
        </form>`
      : '';
    return `<div class="stack">
      ${confirmation}${reset}${code}
      <form id="invite-employee" class="card">
        <h3>Invite an employee</h3>
        <label>Display name<input name="name" maxlength="80" required></label>
        <label>Employee login<input name="login" pattern="[a-zA-Z0-9_.@-]{2,100}" autocapitalize="none" spellcheck="false" required></label>
        <button class="primary">Create invite code</button>
      </form>
      <h3>Employees</h3>
      ${employees.map((p) => this.employeeRow(p)).join('')}
      <h3>Recent access activity</h3>
      ${
        events
          .map(
            (e) => `<div class="summary">
        <b>${esc(e.action)}</b>
        <p>${esc(e.actor ? employeeName(e.actor) : 'Server console')} · ${esc(employeeName(e.employee))}</p>
        ${e.line ? `<small>Space ID ${esc(e.line)}</small>` : ''}<small>${when(e.created)}</small>
      </div>`,
          )
          .join('') || '<p>Access changes will appear here.</p>'
      }
    </div>`;
  },
  employeeRow(p) {
    const status = p.admin
      ? 'Administrator'
      : p.purpose === 'invite'
        ? p.code_active
          ? 'Invite pending'
          : 'Needs new invite'
        : p.purpose === 'reset'
          ? p.code_active
            ? 'Passphrase reset pending'
            : 'Needs new reset code'
          : p.enabled
            ? 'Active'
            : 'Offboarded';
    const actions =
      !p.admin && (p.enabled || p.purpose)
        ? `<div class="row wrap">
        ${button('employee-code', p.purpose === 'invite' ? 'New invite code' : 'Reset passphrase', p.id)}
        ${p.sessions ? button('employee-sign-out', 'Sign out all', p.id) : ''}
        ${button('review-offboard', 'Offboard…', p.id, 'danger')}
      </div>`
        : '';
    return `<article class="card employee" id="employee-${esc(p.id)}">
      <div><b>${esc(p.name)}</b><small>${esc(p.login)} · ${status}</small></div>
      <small>${p.owned} owned · ${p.shared} shared · ${p.sessions} active ${p.sessions === 1 ? 'session' : 'sessions'}</small>
      ${actions}
    </article>`;
  },
  async mutate(path, body, name) {
    const result = await api('/api/admin/' + path, body);
    this.code = result.code ? { ...result, name } : null;
    this.confirmation = null;
    this.resetTarget = null;
    await this.refresh();
    if (screen === 'employees') {
      panel();
      const focus =
        $('#issued-code') ||
        (body.employee && document.getElementById('employee-' + body.employee));
      if (focus) {
        focus.setAttribute('tabindex', focus.tagName === 'INPUT' ? '0' : '-1');
        focus.focus();
      }
    }
  },
};

function activationMode(active) {
  $('#credentials').hidden = active;
  $('#activate-employee').reset();
  $('#activate-employee').hidden = !active;
  $(active ? '#activate-employee [name=code]' : '#credentials [name=login]').focus();
}
