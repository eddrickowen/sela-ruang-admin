/* ==========================================================================
   Sela Reusable UI Component Library & Workspace Governance (v0.4.0)
   Single source of truth for modals, pickers, confirm dialogs, callouts,
   key-value cards, search boxes, account chips, and RBAC / sender access.
   ========================================================================== */

const uiEn = () => D?.prefs?.language !== 'id';
const uiT = (en, id) => uiEn() ? en : id;

const ROLE_META = {
  head_admin: { en: 'Head Admin', id: 'Head Admin', tone: 'fern', descEn: 'Full workspace, account & team access', descId: 'Akses penuh ruang kerja, akun & tim' },
  supervisor: { en: 'Supervisor', id: 'Supervisor', tone: 'blue', descEn: 'Manage chats, handovers, orders & rules', descId: 'Kelola chat, serah terima, pesanan & aturan' },
  agent:      { en: 'Agent',      id: 'Agen',       tone: 'violet', descEn: 'Reply on authorized WhatsApp accounts', descId: 'Balas pada akun WhatsApp yang diizinkan' },
  viewer:     { en: 'Viewer',     id: 'Pemantau',   tone: 'neutral', descEn: 'Read-only monitoring & internal notes', descId: 'Pantau baca-saja & catatan internal' }
};

const DEFAULT_PHONES = {
  cs: '+62 812-0001-0101',
  gd: '+62 812-0001-0102',
  pj: '+62 812-0001-0103'
};

function ensureGovernance() {
  if (!D || typeof D !== 'object') return;
  if (!Array.isArray(D.staff) || !D.staff.length) {
    D.staff = STAFF.filter(s => s !== 'Belum ditugaskan');
  }
  if (!Array.isArray(D.team)) {
    D.team = D.staff.map((name, idx) => ({
      name,
      role: idx === 0 ? 'head_admin' : idx === 1 ? 'supervisor' : 'agent'
    }));
  }
  // Keep D.team and D.staff strictly synchronized
  for (const name of D.staff) {
    if (!D.team.some(m => m.name === name)) {
      D.team.push({ name, role: name === D.prefs?.name ? 'head_admin' : 'agent' });
    }
  }
  D.team = D.team.filter(m => D.staff.includes(m.name));
  // Keep the scheduling identity stable across renames and staff turnover.
  for (const member of D.team) member.id ||= makeId();
  if (!D.team.some(m => m.role === 'head_admin') && D.team[0]) {
    D.team[0].role = 'head_admin';
  }
  // Active acting admin defaults to Head Admin
  if (!D.prefs) D.prefs = { name: D.staff[0], workspace: 'Nusa Studio' };
  if (!D.prefs.activeAdmin || !D.staff.includes(D.prefs.activeAdmin)) {
    D.prefs.activeAdmin = D.staff.includes(D.prefs.name) ? D.prefs.name : D.staff[0];
  }
  // Enrich every WhatsApp account with phone, provider, authState & sender permissions
  const allMembers = D.staff.slice();
  const [m0, m1, m2] = allMembers;
  for (const a of (D.accounts || [])) {
    if (!a.phone) a.phone = DEFAULT_PHONES[a.id] || '+62 812-' + String(1000 + Math.abs(hashText(a.id)) % 9000) + '-0199';
    if (!a.provider) a.provider = a.id === 'cs' ? 'cloud' : 'qr';
    if (!a.authState) a.authState = a.online ? 'connected' : 'paused';
    if (!a.lastSync) a.lastSync = 'Synced just now';
    if (typeof a.allowCrossReply !== 'boolean') a.allowCrossReply = true;
    if (!Array.isArray(a.allowedStaff)) {
      // Realistic default separation of duties so authorization is immediately demonstrable
      if (a.id === 'gd') a.allowedStaff = [m0, m2].filter(Boolean);
      else if (a.id === 'pj') a.allowedStaff = [m0, m1].filter(Boolean);
      else a.allowedStaff = allMembers.slice();
    } else {
      a.allowedStaff = a.allowedStaff.filter(n => D.staff.includes(n));
    }
    // Always ensure at least Head Admin stays authorized if empty
    const heads = D.team.filter(m => m.role === 'head_admin').map(m => m.name);
    for (const h of heads) {
      if (!a.allowedStaff.includes(h)) a.allowedStaff.unshift(h);
    }
  }
}

function hashText(s) {
  let h = 0;
  for (let i = 0; i < String(s || '').length; i++) h = ((h << 5) - h + String(s).charCodeAt(i)) | 0;
  return h;
}

function currentAdmin() {
  ensureGovernance();
  return D.prefs.activeAdmin || D.prefs.name || D.staff[0];
}

function currentMember() {
  ensureGovernance();
  const name = currentAdmin();
  return D.team.find(m => m.name === name) || { name, role: 'head_admin' };
}

function currentRole() {
  return currentMember().role || 'agent';
}

function roleLabel(role) {
  const m = ROLE_META[role] || ROLE_META.agent;
  return uiEn() ? m.en : m.id;
}

function canManageWorkspace() {
  const r = currentRole();
  return r === 'head_admin' || r === 'supervisor';
}

function isHeadAdmin() {
  return currentRole() === 'head_admin';
}

function isViewer() {
  return currentRole() === 'viewer';
}

function requireEditor() {
  if (!isViewer()) return true;
  const message = uiT('Viewer role is read-only', 'Peran pemantau hanya baca');
  if (modal.open) modalError(message);
  else notify(message);
  return false;
}

// Forms have independent submit handlers. Check the current role before any of
// them writes, even if the form was opened by a different acting member.
document.addEventListener('submit', event => {
  const form = event.target;
  if (form.id === 'workspace-form' && ['tool', 'askSelection'].includes(form.dataset.kind)) return;
  if (!requireEditor()) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }
}, true);

function canEditMember(targetMember) {
  if (!canManageWorkspace() || !targetMember) return false;
  if (targetMember.role === 'head_admin' && !isHeadAdmin()) return false;
  return true;
}

function isStaffAuthorizedOnAccount(acc, memberName = currentAdmin()) {
  if (!acc) return false;
  ensureGovernance();
  const member = D.team.find(m => m.name === memberName);
  if (!member) return false;
  if (member.role === 'viewer') return false;
  if (member.role === 'head_admin') return true;
  return Array.isArray(acc.allowedStaff) && acc.allowedStaff.includes(memberName);
}

function canSendAs(acc, c = null, memberName = currentAdmin()) {
  if (!acc) return { ok: false, reason: uiT('Account unavailable', 'Akun tidak tersedia') };
  const member = D.team.find(m => m.name === memberName);
  if (member?.role === 'viewer') {
    return { ok: false, reason: uiT('Viewer role is read-only', 'Peran pemantau hanya baca') };
  }
  if (!acc.online || acc.authState === 'paused') {
    return { ok: false, reason: uiT('Session paused — reconnect in Settings', 'Sesi dijeda — sambungkan di Pengaturan') };
  }
  if (acc.authState === 'pending') {
    return { ok: false, reason: uiT('Pending QR/API authorization — connect in Settings', 'Menunggu otorisasi QR/API — hubungkan di Pengaturan') };
  }
  if (acc.authState === 'expired') {
    return { ok: false, reason: uiT('Session expired — re-authorize WhatsApp', 'Sesi kedaluwarsa — otorisasi ulang WhatsApp') };
  }
  if (!isStaffAuthorizedOnAccount(acc, memberName)) {
    return { ok: false, reason: uiT(`Not authorized for ${memberName.split(' ')[0]}`, `Tidak diizinkan untuk ${memberName.split(' ')[0]}`) };
  }
  if (c && c.group && acc.id !== c.acc) {
    return { ok: false, reason: uiT('WhatsApp groups can only reply from their host account', 'Grup WhatsApp hanya bisa dibalas dari akun utamanya') };
  }
  if (c && acc.id !== c.acc) {
    const primary = account(c.acc);
    if (primary && primary.allowCrossReply === false) {
      return { ok: false, reason: uiT(`Cross-account reply locked on ${primary.name}`, `Balas lintas akun dikunci pada ${primary.name}`) };
    }
  }
  return { ok: true, reason: '' };
}

function accountStatusMeta(acc) {
  if (!acc) return { label: uiT('Offline', 'Terputus'), tone: 'neutral' };
  if (acc.authState === 'pending') return { label: uiT('Pending', 'Menunggu'), tone: 'amber' };
  if (acc.authState === 'expired') return { label: uiT('Expired', 'Kedaluwarsa'), tone: 'rose' };
  if (!acc.online || acc.authState === 'paused') return { label: uiT('Paused', 'Dijeda'), tone: 'amber' };
  return { label: uiT('Connected', 'Terhubung'), tone: 'fern' };
}

/* ==========================================================================
   Canonical Reusable UI Component Builders (window.UI)
   ========================================================================== */
const UI = {
  accountIconBox(acc) {
    if (!acc) return '';
    return `<span class="ui-acc-box tone-${E(acc.tone || 'fern')}"><i class="tiny-dot ${E(acc.tone || 'fern')}" aria-hidden="true"></i>${I(acc.icon || 'smartphone', 15)}</span>`;
  },

  accountBadge(acc, opts = {}) {
    if (!acc) return '';
    const st = accountStatusMeta(acc);
    return `<span class="ui-acc-chip"><i class="tiny-dot ${E(acc.tone || 'fern')}"></i><span>${E(acc.name)}</span>${opts.showPhone && acc.phone ? `<small>${E(acc.phone)}</small>` : ''}${opts.showStatus ? pill(st.label, st.tone) : ''}</span>`;
  },

  pickerRow({ leading = '', title = '', subtitle = '', badge = '', selected = false, disabled = false, locked = false, attrs = '', cls = '' }) {
    const trail = `${badge}${selected ? `<span class="ui-row-check">${I('check', 16)}</span>` : locked ? `<span class="ui-row-lock">${I('lock-keyhole', 14)}</span>` : ''}`;
    return `<button type="button" class="ui-picker-row ${selected ? 'is-selected' : ''} ${disabled ? 'is-disabled' : ''} ${cls}" ${attrs} ${disabled ? 'disabled' : ''}>
      ${leading ? `<span class="ui-row-lead">${leading}</span>` : ''}
      <span class="ui-row-copy"><b>${E(title)}</b>${subtitle ? `<small>${E(subtitle)}</small>` : ''}</span>
      ${trail ? `<span class="ui-row-trail">${trail}</span>` : ''}
    </button>`;
  },

  pickerList(items, { id = '', emptyIcon = 'search-x', emptyTitle = '', emptyDesc = '', scroll = true, cls = '' } = {}) {
    const listHtml = items.length ? items.join('') : UI.emptyBox(emptyIcon, emptyTitle || uiT('Nothing found', 'Tidak ada hasil'), emptyDesc);
    return `<div ${id ? `id="${E(id)}"` : ''} class="ui-picker-list ${scroll ? 'is-scrollable' : ''} ${cls}">${listHtml}</div>`;
  },

  callout({ tone = 'info', icon = 'info', title = '', text = '', actionHtml = '' }) {
    return `<div class="ui-callout tone-${E(tone)}">
      <span class="ui-callout-ic">${I(icon, 16)}</span>
      <div class="ui-callout-copy">${title ? `<b>${E(title)}</b>` : ''}${text ? `<p>${E(text)}</p>` : ''}</div>
      ${actionHtml ? `<div class="ui-callout-act">${actionHtml}</div>` : ''}
    </div>`;
  },

  kvList(rows) {
    return `<dl class="ui-kv-list">${rows.map(r => `<div class="ui-kv-row"><dt>${r.icon ? I(r.icon, 14) : ''}<span>${E(r.label)}</span></dt><dd>${r.raw ? r.value : E(r.value)}</dd></div>`).join('')}</dl>`;
  },

  searchBox({ id = '', placeholder = '', value = '', ariaLabel = '', pillShape = true, cls = '' }) {
    return `<label class="searchfield ui-search ${pillShape ? 'is-pill' : ''} ${cls}">${I('search', 15)}<input ${id ? `id="${E(id)}"` : ''} aria-label="${E(ariaLabel || placeholder)}" placeholder="${E(placeholder)}" value="${E(value)}"></label>`;
  },

  emptyBox(icon = 'inbox', title = '', desc = '') {
    return `<div class="ui-empty-box">${I(icon, 20)}<b>${E(title)}</b>${desc ? `<small>${E(desc)}</small>` : ''}</div>`;
  },

  sectionHead(title, { count = null, actionHtml = '' } = {}) {
    return `<div class="ui-sec-head"><h3>${E(title)}${typeof count === 'number' ? `<span class="shelf-count">${count}</span>` : ''}</h3>${actionHtml}</div>`;
  },

  dialogFooter(leftHtml = '', rightHtml = '') {
    return `<div class="ui-dialog-foot"><div class="ui-foot-left">${leftHtml}</div><div class="ui-foot-right">${rightHtml}</div></div>`;
  },

  confirmDialog({ title, message, detail = '', confirmLabel, confirmIcon = 'trash-2', confirmAttrs = '', danger = true, extraHtml = '' }) {
    const html = `
      <div class="ui-confirm-body">
        <p>${message}</p>
        ${detail ? `<small class="ui-confirm-detail">${E(detail)}</small>` : ''}
        ${extraHtml}
      </div>
      ${UI.dialogFooter('', `${btn('', uiT('Cancel', 'Batal'), 'close')}<button type="button" class="btn ${danger ? 'danger' : 'primary'}" ${confirmAttrs}>${confirmIcon ? I(confirmIcon, 15) : ''}${E(confirmLabel)}</button>`)}
    `;
    showModal(title, html);
  },

  /* Unified Add / Edit Account & Sender Authorization Modal */
  accountFormModal(acc = null) {
    ensureGovernance();
    const isNew = !acc;
    const members = D.team || [];
    const allowed = acc ? acc.allowedStaff : members.map(m => m.name);
    const provider = acc?.provider || 'qr';
    const allowCross = acc ? acc.allowCrossReply !== false : true;
    const html = `<form id="workspace-form" data-kind="${isNew ? 'accountCreate' : 'accountEdit'}" data-id="${E(acc?.id || '')}">
      <div class="ui-form-grid">
        ${field(uiT('Display name', 'Nama tampilan'), 'name', acc?.name || '')}
        ${field(uiT('WhatsApp phone number', 'Nomor WhatsApp'), 'phone', acc?.phone || '+62 812-', 'tel', false)}
      </div>
      <div class="ui-form-grid">
        ${selField(uiT('Account type', 'Jenis akun'), 'icon', [
          ['headset', uiT('Customer service', 'Layanan pelanggan')],
          ['warehouse', uiT('Warehouse', 'Gudang')],
          ['shopping-bag', uiT('Sales', 'Penjualan')],
          ['smartphone', uiT('General line', 'Saluran umum')]
        ], acc?.icon || 'headset')}
        ${selField(uiT('Accent color', 'Warna penanda'), 'tone', [
          ['fern', uiT('Green', 'Hijau')],
          ['blue', uiT('Blue', 'Biru')],
          ['violet', uiT('Violet', 'Ungu')],
          ['amber', uiT('Amber', 'Kuning')],
          ['rose', uiT('Rose', 'Merah muda')]
        ], acc?.tone || ACCENTS[D.accounts.length % ACCENTS.length])}
      </div>
      ${selField(uiT('Connection method', 'Metode koneksi'), 'provider', [
        ['qr', uiT('WhatsApp Web (QR pairing)', 'WhatsApp Web (pindai QR)')],
        ['cloud', uiT('WhatsApp Business Cloud API', 'WhatsApp Business Cloud API')]
      ], provider)}
      <fieldset class="ui-access-box">
        <legend>${uiT('Authorized senders (Reply as)', 'Admin yang diizinkan (Balas sebagai)')}</legend>
        <p class="ui-field-hint">${uiT('Choose which team members can send replies or switch Reply as onto this number. Head Admins always have access.', 'Pilih anggota tim yang boleh mengirim balasan atau memakai Balas sebagai pada nomor ini. Head Admin selalu memiliki akses.')}</p>
        <div class="ui-member-checks">
          ${members.map(m => {
            const isHead = m.role === 'head_admin';
            const isViewer = m.role === 'viewer';
            const checked = isHead || (!isViewer && allowed.includes(m.name));
            return `<label class="ui-check-row ${isHead || isViewer ? 'is-locked' : ''}">
              <input type="checkbox" name="allowedStaff" value="${E(m.name)}" ${checked ? 'checked' : ''} ${isHead || isViewer ? 'disabled' : ''}>
              ${who({ img: 'initial', name: m.name }, 24)}
              <span class="ui-check-copy"><b>${E(m.name)}</b><small>${E(roleLabel(m.role))}</small></span>
              ${isHead ? pill(uiT('Always allowed', 'Selalu diizinkan'), 'fern') : isViewer ? pill(uiT('Read-only', 'Baca saja'), 'neutral') : ''}
            </label>`;
          }).join('')}
        </div>
      </fieldset>
      <label class="ui-inline-toggle">
        <input type="checkbox" name="allowCrossReply" ${allowCross ? 'checked' : ''}>
        <span><b>${uiT('Allow cross-account Reply as', 'Izinkan Balas sebagai lintas akun')}</b><small>${uiT('When off, chats arriving on this number are strictly locked to replying from this number only.', 'Jika dimatikan, chat yang masuk ke nomor ini terkunci agar hanya dibalas dari nomor ini saja.')}</small></span>
      </label>
      <div class="formfoot">${btn('', uiT('Cancel', 'Batal'), 'close')}<button class="btn primary" type="submit">${E(isNew ? uiT('Continue to connect →', 'Lanjut hubungkan →') : uiT('Save account & access', 'Simpan akun & akses'))}</button></div>
    </form>`;
    showModal(isNew ? uiT('Add WhatsApp account', 'Tambah akun WhatsApp') : uiT('Account & access settings', 'Pengaturan akun & akses'), html);
  },

  /* Interactive WhatsApp Pairing / Authorization Step */
  connectAccountModal(acc, isNew = false) {
    if (!acc) return;
    const isCloud = acc.provider === 'cloud';
    const qrSvg = `<svg class="ui-qr-svg" viewBox="0 0 120 120" width="136" height="136" aria-hidden="true">
      <rect width="120" height="120" rx="10" fill="#ffffff"/>
      <g fill="#11181c">
        <rect x="10" y="10" width="28" height="28" rx="3"/><rect x="15" y="15" width="18" height="18" rx="1" fill="#fff"/><rect x="19" y="19" width="10" height="10" rx="1"/>
        <rect x="82" y="10" width="28" height="28" rx="3"/><rect x="87" y="15" width="18" height="18" rx="1" fill="#fff"/><rect x="91" y="19" width="10" height="10" rx="1"/>
        <rect x="10" y="82" width="28" height="28" rx="3"/><rect x="15" y="87" width="18" height="18" rx="1" fill="#fff"/><rect x="19" y="91" width="10" height="10" rx="1"/>
        <rect x="46" y="12" width="8" height="8"/><rect x="60" y="12" width="14" height="8"/><rect x="46" y="26" width="14" height="8"/><rect x="66" y="26" width="8" height="14"/>
        <rect x="12" y="46" width="14" height="8"/><rect x="32" y="46" width="8" height="14"/><rect x="46" y="46" width="20" height="20" rx="3" fill="#18a36e"/>
        <rect x="72" y="46" width="12" height="8"/><rect x="90" y="46" width="18" height="8"/><rect x="12" y="60" width="12" height="14"/>
        <rect x="30" y="66" width="10" height="10"/><rect x="72" y="60" width="8" height="16"/><rect x="86" y="60" width="10" height="10"/><rect x="100" y="60" width="8" height="16"/>
        <rect x="46" y="74" width="14" height="8"/><rect x="64" y="82" width="12" height="12"/><rect x="46" y="88" width="10" height="20"/><rect x="82" y="82" width="14" height="8"/>
        <rect x="100" y="82" width="8" height="26"/><rect x="64" y="100" width="18" height="8"/><rect x="86" y="96" width="10" height="12"/>
      </g>
    </svg>`;
    const html = `
      <div class="ui-connect-head">${UI.accountIconBox(acc)}<div><b>${E(acc.name)}</b><small>${E(acc.phone || '')} · ${E(isCloud ? 'WhatsApp Business Cloud API' : 'WhatsApp Web QR')}</small></div>${pill(accountStatusMeta(acc).label, accountStatusMeta(acc).tone)}</div>
      ${isCloud ? `
        <div class="ui-connect-box">
          ${field(uiT('Meta Phone Number ID (demo)', 'ID Nomor Telepon Meta (demo)'), 'phoneId', '109283746510293', 'text', false)}
          ${field(uiT('Permanent Access Token (demo)', 'Token Akses Permanen (demo)'), 'token', 'EAAJ-sela-demo-token-••••••••', 'text', false)}
          <small class="ui-field-hint">${uiT('Prototype simulation — no live WhatsApp webhook is called until backend integration.', 'Simulasi prototipe — belum memanggil webhook WhatsApp asli sebelum integrasi backend.')}</small>
        </div>
      ` : `
        <div class="ui-qr-stage">
          ${qrSvg}
          <ol class="ui-qr-steps">
            <li>${uiT('Open WhatsApp on the business phone for', 'Buka WhatsApp di ponsel bisnis untuk')} <b>${E(acc.name)}</b></li>
            <li>${uiT('Tap Settings → Linked Devices → Link a Device', 'Ketuk Setelan → Perangkat Tertaut → Tautkan Perangkat')}</li>
            <li>${uiT('Point your phone camera at this code to authorize Sela', 'Arahkan kamera ponsel ke kode ini untuk mengotorisasi Sela')}</li>
          </ol>
        </div>
      `}
      ${UI.dialogFooter(
        isNew ? `<button type="button" class="btn secondary" ${action('editAccount', acc.id)}>${I('chevron-left', 14)}${uiT('Back to access', 'Kembali ke akses')}</button>` : '',
        `${btn('', uiT('Later', 'Nanti'), 'close')}<button type="button" class="btn primary" ${action('authorizeAccount', acc.id)}>${I('check', 15)}${isCloud ? uiT('Verify & connect API', 'Verifikasi & hubungkan API') : uiT('Simulate QR scan & authorize', 'Simulasikan pindai QR & otorisasi')}</button>`
      )}
    `;
    showModal(uiT('Connect & authorize WhatsApp', 'Hubungkan & otorisasi WhatsApp'), html);
  },

  /* Safe Delete Account Modal with Target Account Migration Chooser */
  deleteAccountModal(acc) {
    if (!acc) return;
    const targets = D.accounts.filter(a => a.id !== acc.id);
    if (!targets.length) {
      notify(uiT('At least one WhatsApp account must stay active', 'Minimal satu akun WhatsApp harus tetap aktif'));
      return;
    }
    const chatCount = D.chats.filter(c => c.acc === acc.id).length;
    const ruleCount = D.rules.filter(r => r.account === acc.id).length;
    const jobCount = D.chats.reduce((n, c) => n + (c.outbox || []).filter(j => j.state !== 'sent' && j.account === acc.id).length, 0);
    const html = `<form id="workspace-form" data-kind="accountDelete" data-id="${E(acc.id)}">
      ${UI.callout({
        tone: 'danger',
        icon: 'circle-alert',
        title: uiT(`Disconnect and delete ${acc.name}?`, `Putuskan dan hapus ${acc.name}?`),
        text: uiT(
          `${chatCount} chats, ${ruleCount} automation rules, and ${jobCount} queued schedules will be reassigned so nothing is lost.`,
          `${chatCount} percakapan, ${ruleCount} aturan otomasi, dan ${jobCount} pesan terjadwal akan dipindahkan agar tidak ada data yang hilang.`
        )
      })}
      ${selField(uiT('Reassign existing chats & rules to', 'Pindahkan percakapan & aturan ke akun'), 'targetAcc', targets.map(t => [t.id, `${t.name} (${t.phone || ''})`]), targets[0].id)}
      <div class="formfoot">${btn('', uiT('Cancel', 'Batal'), 'close')}<button class="btn danger" type="submit">${I('trash-2', 15)}${uiT('Migrate & delete account', 'Pindahkan & hapus akun')}</button></div>
    </form>`;
    showModal(uiT('Delete WhatsApp account', 'Hapus akun WhatsApp'), html);
  }
};

/* ==========================================================================
   Reusable Resizable Sidebar / Split-Pane Controller (v0.4.1)
   Supports Inbox list, Right Inspector (all tabs & drawer), Split Toolpane,
   and Lists sidebar. Excludes far-left navigation rail per user preference.
   ========================================================================== */
const PANE_SPECS = {
  list:      { cssVar: '--pane-list',      min: 220, max: 480, def: 310, edge: 'right', labelEn: 'Resize inbox list',       labelId: 'Ubah lebar daftar inbox' },
  inspector: { cssVar: '--pane-inspector', min: 260, max: 540, def: 315, edge: 'left',  labelEn: 'Resize conversation panel', labelId: 'Ubah lebar panel percakapan' },
  tool:      { cssVar: '--pane-tool',      min: 360, max: 960, def: 540, edge: 'left',  labelEn: 'Resize tool panel',       labelId: 'Ubah lebar panel alat' },
  listsCol:  { cssVar: '--pane-lists',     min: 160, max: 380, def: 220, edge: 'right', labelEn: 'Resize saved lists',      labelId: 'Ubah lebar daftar tersimpan' }
};

function paneBounds(key, hostEl) {
  const spec = PANE_SPECS[key];
  const panes = document.querySelector('.panes');
  const total = panes?.clientWidth || window.innerWidth;
  if (key === 'list') {
    const inspEl = (!desk.hidden && !panes?.classList.contains('has-tool')) ? document.querySelector('.inspector') : null;
    const inspW = (inspEl && getComputedStyle(inspEl).position !== 'absolute') ? (inspEl.offsetWidth || 0) : 0;
    const toolW = (panes?.classList.contains('has-tool') && !panes.classList.contains('tool-max')) ? (document.querySelector('.toolpane')?.offsetWidth || 0) : 0;
    const maxSafe = Math.max(spec.min, Math.min(spec.max, total - inspW - toolW - 320));
    return { min: spec.min, max: maxSafe };
  }
  if (key === 'inspector') {
    const isDrawer = hostEl?.classList.contains('drawer-open') && getComputedStyle(hostEl).position === 'absolute';
    const listW = isDrawer ? 0 : (document.querySelector('.chatlist')?.offsetWidth || 0);
    const maxSafe = Math.max(spec.min, Math.min(spec.max, isDrawer ? Math.floor(total * 0.9) : (total - listW - 320)));
    return { min: spec.min, max: maxSafe };
  }
  if (key === 'tool') {
    const listW = (window.innerWidth >= 1180) ? (document.querySelector('.chatlist')?.offsetWidth || 0) : 0;
    const maxSafe = Math.max(spec.min, Math.min(spec.max, total - listW - 320));
    return { min: spec.min, max: maxSafe };
  }
  if (key === 'listsCol') {
    const layoutW = hostEl?.parentElement?.clientWidth || 720;
    return { min: spec.min, max: Math.max(spec.min, Math.min(spec.max, Math.floor(layoutW * 0.45))) };
  }
  return { min: spec.min, max: spec.max };
}

function paneVarTarget(key) {
  return key === 'listsCol' ? document.querySelector('.collection-layout') : document.querySelector('.panes');
}

function applyPaneWidths() {
  const root = document.documentElement;
  const saved = D?.prefs?.paneWidths || {};
  const panes = document.querySelector('.panes');
  const listsLayout = document.querySelector('.collection-layout');
  const total = panes?.clientWidth || Math.max(0, window.innerWidth - 54);
  const hasTool = Boolean(panes?.classList.contains('has-tool'));
  const toolMax = Boolean(panes?.classList.contains('tool-max'));
  const dockedInsp = Boolean(panes && !hasTool && !panes.classList.contains('no-inspector') && !panes.classList.contains('focus-thread') && window.innerWidth > 1050 && panes.querySelector(':scope > .inspector'));
  const dockedList = Boolean(panes && !panes.classList.contains('focus-thread') && (!hasTool || (!toolMax && window.innerWidth >= 1180)));

  const resolved = {};
  for (const [key, spec] of Object.entries(PANE_SPECS)) {
    root.style.removeProperty(spec.cssVar);
    const v = Number(saved[key]);
    if (Number.isFinite(v) && v >= spec.min) resolved[key] = Math.min(spec.max, Math.round(v));
  }

  // Clamp applied desktop pane widths safely to current viewport without overwriting saved prefs
  if (window.innerWidth > 640 && total > 0) {
    if (!hasTool && dockedList && dockedInsp) {
      const budget = Math.max(PANE_SPECS.list.min + PANE_SPECS.inspector.min, total - 320);
      const l = resolved.list ?? PANE_SPECS.list.def;
      const r = resolved.inspector ?? PANE_SPECS.inspector.def;
      if (l + r > budget) {
        const excess = l + r - budget;
        if (resolved.list != null) resolved.list = Math.max(PANE_SPECS.list.min, Math.round(l - excess * (l / (l + r))));
        if (resolved.inspector != null) resolved.inspector = Math.max(PANE_SPECS.inspector.min, Math.round(r - excess * (r / (l + r))));
      }
    } else if (!hasTool && dockedList && resolved.list != null) {
      resolved.list = Math.max(PANE_SPECS.list.min, Math.min(resolved.list, Math.max(PANE_SPECS.list.min, total - 320)));
    }
    if (hasTool && !toolMax && window.innerWidth > 820) {
      const l = (window.innerWidth >= 1180) ? (resolved.list ?? 260) : 0;
      const minThread = window.innerWidth >= 1180 ? 320 : 280;
      if (resolved.tool != null) {
        resolved.tool = Math.max(PANE_SPECS.tool.min, Math.min(resolved.tool, Math.max(PANE_SPECS.tool.min, total - l - minThread)));
      }
      if (window.innerWidth >= 1180 && resolved.list != null) {
        const t = resolved.tool ?? PANE_SPECS.tool.def;
        resolved.list = Math.max(PANE_SPECS.list.min, Math.min(resolved.list, Math.max(PANE_SPECS.list.min, total - t - 320)));
      }
    }
    if (resolved.listsCol != null) {
      const layoutW = listsLayout?.clientWidth || 720;
      resolved.listsCol = Math.max(PANE_SPECS.listsCol.min, Math.min(resolved.listsCol, Math.max(PANE_SPECS.listsCol.min, Math.floor(layoutW * 0.45))));
    }
  }

  for (const [key, spec] of Object.entries(PANE_SPECS)) {
    const targetEl = key === 'listsCol' ? listsLayout : panes;
    if (!targetEl) continue;
    if (resolved[key] != null) targetEl.style.setProperty(spec.cssVar, resolved[key] + 'px');
    else targetEl.style.removeProperty(spec.cssVar);
  }
}

function savePaneWidth(key, px) {
  D.prefs ||= {};
  D.prefs.paneWidths ||= {};
  if (px === null) delete D.prefs.paneWidths[key];
  else D.prefs.paneWidths[key] = Math.round(px);
  applyPaneWidths();
  save();
}

function mountResizer(hostEl, key) {
  if (!hostEl || hostEl.querySelector(`:scope > .ui-resizer[data-pane="${key}"]`)) return;
  const spec = PANE_SPECS[key];
  const handle = document.createElement('div');
  handle.className = `ui-resizer is-${spec.edge}`;
  handle.dataset.pane = key;
  handle.setAttribute('role', 'separator');
  handle.setAttribute('aria-orientation', 'vertical');
  handle.setAttribute('aria-valuemin', String(spec.min));
  handle.setAttribute('aria-valuemax', String(spec.max));
  handle.setAttribute('tabindex', '0');
  const label = uiEn() ? spec.labelEn : spec.labelId;
  const hint = uiT('Drag to resize · Double-click to reset', 'Seret untuk ubah ukuran · Klik ganda untuk reset');
  handle.setAttribute('aria-label', label);
  handle.setAttribute('title', `${label} · ${hint}`);
  handle.innerHTML = '<i class="ui-resizer-bar" aria-hidden="true"></i>';

  handle.addEventListener('pointerdown', e => {
    if (e.button !== 0 || window.innerWidth <= 640) return;
    e.preventDefault();
    if (typeof hideHoverTip === 'function') hideHoverTip();
    const startX = e.clientX;
    const startW = hostEl.getBoundingClientRect().width;
    const bounds = paneBounds(key, hostEl);
    const isDrawer = key === 'inspector' && getComputedStyle(hostEl).position === 'absolute';
    const targetEl = isDrawer ? hostEl : paneVarTarget(key);
    const cols = (!isDrawer && targetEl) ? getComputedStyle(targetEl).gridTemplateColumns.trim().split(/\s+/) : [];
    const flexIdx = (key === 'list' || key === 'listsCol') ? 1 : (cols.length >= 2 ? cols.length - 2 : -1);
    const colIdx = (key === 'list' || key === 'listsCol') ? 0 : (cols.length - 1);
    const dir = spec.edge === 'right' ? 1 : -1;
    let currentW = startW;
    let dragRaf = 0;
    handle.classList.add('is-dragging');
    document.body.classList.add('is-resizing-pane');
    handle.setPointerCapture?.(e.pointerId);

    const flushDrag = () => {
      dragRaf = 0;
      const px = Math.round(currentW) + 'px';
      if (isDrawer) {
        hostEl.style.width = px;
      } else if (targetEl && cols.length && colIdx >= 0) {
        cols[colIdx] = px;
        if (flexIdx >= 0 && cols[flexIdx]) cols[flexIdx] = 'minmax(0, 1fr)';
        targetEl.style.gridTemplateColumns = cols.join(' ');
      } else {
        targetEl?.style.setProperty(spec.cssVar, px);
      }
    };
    const onMove = ev => {
      currentW = Math.max(bounds.min, Math.min(bounds.max, startW + (ev.clientX - startX) * dir));
      if (!dragRaf) dragRaf = requestAnimationFrame(flushDrag);
    };
    const onUp = () => {
      if (dragRaf) {
        cancelAnimationFrame(dragRaf);
        dragRaf = 0;
      }
      if (isDrawer) hostEl.style.removeProperty('width');
      else targetEl?.style.removeProperty('grid-template-columns');
      handle.setAttribute('aria-valuenow', String(Math.round(currentW)));
      handle.classList.remove('is-dragging');
      document.body.classList.remove('is-resizing-pane');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      if (Math.abs(currentW - startW) >= 2) savePaneWidth(key, currentW);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  });

  handle.addEventListener('dblclick', e => {
    e.preventDefault();
    savePaneWidth(key, null);
    notify(uiT('Panel width reset to default', 'Lebar panel dikembalikan ke bawaan'));
  });

  handle.addEventListener('keydown', e => {
    if (window.innerWidth <= 640) return;
    const dir = spec.edge === 'right' ? 1 : -1;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const step = (e.key === 'ArrowRight' ? 16 : -16) * dir;
      const { min, max } = paneBounds(key, hostEl);
      const next = Math.max(min, Math.min(max, hostEl.getBoundingClientRect().width + step));
      savePaneWidth(key, next);
      handle.setAttribute('aria-valuenow', String(Math.round(next)));
    } else if (e.key === 'Home' || e.key === 'Enter') {
      e.preventDefault();
      savePaneWidth(key, null);
      notify(uiT('Panel width reset to default', 'Lebar panel dikembalikan ke bawaan'));
    }
  });

  hostEl.appendChild(handle);
}

function attachPaneResizers() {
  applyPaneWidths();
  if (window.innerWidth <= 640) return;
  const panes = document.querySelector('.panes');
  if (!panes) return;
  const isFocus = panes.classList.contains('focus-thread');
  const hasTool = panes.classList.contains('has-tool');
  const toolMax = panes.classList.contains('tool-max');
  if (!isFocus && (!hasTool || (!toolMax && window.innerWidth >= 1180))) {
    mountResizer(panes.querySelector(':scope > .chatlist'), 'list');
  }
  const insp = panes.querySelector(':scope > .inspector');
  if (insp && getComputedStyle(insp).display !== 'none') {
    mountResizer(insp, 'inspector');
  }
  if (hasTool && !toolMax && window.innerWidth > 820) {
    mountResizer(panes.querySelector(':scope > .toolpane'), 'tool');
  }
  const listsCol = document.querySelector('.collection-layout > .collection-tabs');
  if (listsCol) mountResizer(listsCol, 'listsCol');
}

let paneResizeRaf = 0;
window.addEventListener('resize', () => {
  if (paneResizeRaf) return;
  paneResizeRaf = requestAnimationFrame(() => {
    paneResizeRaf = 0;
    attachPaneResizers();
  });
});


