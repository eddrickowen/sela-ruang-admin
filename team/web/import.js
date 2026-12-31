'use strict';

// The export never goes to the API. Only the reviewed subset reaches onShare.
const SelaImport = (() => {
  const sizeLimit = 2 * 1024 ** 2;
  const pad = (n) => String(n).padStart(2, '0');
  const datePattern = String.raw`(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})`;
  const clockPattern = String.raw`(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?(?:\s*([ap])\.?\s*m\.?)?`;
  const header = (first, second) =>
    new RegExp(String.raw`^\[?${first}(?:,\s*|\s+)${second}(?:\]\s*(?:-\s+)?|\s+-\s+)(.*)$`, 'i');
  const dateFirst = header(datePattern, clockPattern);
  const clockFirst = header(clockPattern, datePattern);

  function timestamp(parts, order) {
    let [d, m, y, h, minute, second, period] = parts;
    if (order === 'mdy') [m, d] = [d, m];
    if (y.length === 2) y = '20' + y;
    d = Number(d);
    m = Number(m);
    h = Number(h);
    if (period) {
      if (h < 1 || h > 12) return null;
      h = (h % 12) + (period.toLowerCase() === 'p' ? 12 : 0);
    }
    if (
      m < 1 ||
      m > 12 ||
      d < 1 ||
      d > new Date(Date.UTC(+y, m, 0)).getUTCDate() ||
      h > 23 ||
      +minute > 59 ||
      +second > 59
    )
      return null;
    return `${y}-${pad(m)}-${pad(d)}T${pad(h)}:${minute}:${second || '00'}`;
  }

  function parse(text, order = 'dmy') {
    if (new TextEncoder().encode(text).length > sizeLimit)
      throw new Error('Choose a shorter excerpt of up to 2 MB.');
    const items = [];
    let skipped = 0,
      current;
    function flush() {
      if (!current) return;
      current.body = current.lines.join('\n').trim();
      delete current.lines;
      if (current.body && current.body.length <= 5000 && current.sender.length <= 100)
        items.push(current);
      else skipped++;
      current = null;
    }
    for (const raw of text.split(/\r\n?|\n/)) {
      const line = raw.replace(/[\u200e\u200f\ufeff]/g, '').trimStart();
      const a = dateFirst.exec(line),
        b = a ? null : clockFirst.exec(line);
      if (!a && !b) {
        // A date-like header in an unsupported format must never be silently
        // joined to the preceding sender's text.
        if (/^\[?\d{1,4}[./:-]\d{1,2}[./:-]\d{1,4}(?:,|\s)|^\[\d/.test(line)) {
          flush();
          skipped++;
        } else if (current) current.lines.push(raw);
        else if (line.trim()) skipped++;
        continue;
      }
      flush();
      const parts = a ? a.slice(1, 8) : [...b.slice(5, 8), ...b.slice(1, 5)];
      const stamp = timestamp(parts, order);
      const match = /^(.{1,100}?):(?:\s+|$)(.*)$/.exec((a || b)[8]);
      if (!stamp || !match || !match[1].trim()) {
        skipped++;
        continue;
      }
      current = { sender: match[1].trim(), phone_time: stamp, lines: [match[2]] };
    }
    flush();
    return { items, skipped };
  }

  const safe = (val) =>
    String(val).replace(
      /[&<>"']/g,
      (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch],
    );
  function timeLabel(stamp) {
    const [day, time] = stamp.split('T');
    const [y, m, d] = day.split('-');
    return `${d}/${m}/${y} · ${time.endsWith(':00') ? time.slice(0, 5) : time}`;
  }
  function encode(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read an attachment. Choose it again.'));
      reader.onload = () => resolve(reader.result.split(',')[1]);
      reader.readAsDataURL(file);
    });
  }

  function mount(root, { chatName, account, audience, onShare, uploads = true, example = '' }) {
    const $ = (q) => root.querySelector(q);
    const size = 18;
    let items = [],
      selected = new Set(),
      files = new Map(),
      offset = 0,
      skipped = 0,
      term = '',
      chosen = false,
      group = '';
    let pending = false;
    const context = `<section class="destination"><small>Sharing to</small><strong>${safe(chatName)}</strong><small>${safe(account)}</small></section>`;
    const option = (cmd, title, primary = false) =>
      `<button type="button" data-step="${cmd}" class="${primary ? 'primary' : ''}">${safe(title)}</button>`;
    const alertBox = '<div class="import-alert warn" role="alert" hidden></div>';
    const rows = () => [...selected].sort((a, b) => a - b);
    const describe = (
      item,
    ) => `<span class="message-copy"><span class="source-person">${safe(item.sender)}</span>
          <small>${timeLabel(item.phone_time)}</small><span class="selection-text" dir="auto">${safe(item.body)}</span></span>`;
    const countText = (n) => n + ' message' + (n === 1 ? '' : 's');
    function warn(message) {
      const el = $('.import-alert');
      el.hidden = !message;
      el.textContent = message;
      if (message) el.scrollIntoView({ block: 'nearest' });
    }
    function step(content) {
      root.innerHTML = content;
      root.parentElement.scrollTop = 0;
      const heading = $('h3');
      heading.tabIndex = -1;
      if (pending) requestAnimationFrame(() => heading.focus({ preventScroll: true }));
    }
    function start() {
      items = [];
      selected.clear();
      files.clear();
      group = '';
      offset = 0;
      term = '';
      chosen = false;
      step(`${context}
      <div><h3>Choose work messages</h3><p>Paste copied messages with timestamps or open a WhatsApp text export. You’ll choose what to share next.</p></div>
      <label>Paste messages<textarea id="excerpt" spellcheck="false" autocomplete="off" placeholder="[09:15, 31/12/26] Rani: Is the order ready?" rows="4"></textarea></label>
      <label>Or choose a .txt file<input type="file" id="export-file" accept=".txt,text/plain"></label>
      <label>Date order<select id="date-order"><option value="dmy">Day / month / year</option><option value="mdy">Month / day / year</option></select></label>
      <small>Only this browser reads the original text. Nothing is selected by default. You can add images or PDFs at review.</small>
      ${alertBox}${option('preview', 'Preview messages', true)}`);
      if (example) $('#excerpt').value = example;
    }
    async function preview() {
      const file = $('#export-file').files[0],
        pasted = $('#excerpt').value;
      const order = $('#date-order').value;
      if (file && pasted.trim())
        throw new Error('Use either pasted messages or one file. Clear the other input first.');
      if (file && (!/\.txt$/i.test(file.name) || file.size > sizeLimit))
        throw new Error('Choose a .txt file up to 2 MB. Extract any ZIP on your device first.');
      let text = pasted;
      if (file) {
        try {
          text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
        } catch {
          throw new Error(
            'Could not read this file. Use a UTF-8 text export or paste a few messages.',
          );
        }
      }
      if (!root.isConnected) return;
      const result = parse(text, order);
      if (!result.items.length)
        throw new Error(
          'No messages recognized. Check the date order and include timestamps and names. For plain text use Shared from WhatsApp in the chat.',
        );
      items = result.items;
      skipped = result.skipped;
      selectView();
    }
    function selectView() {
      step(`${context}
        <div><h3>${countText(items.length)} found</h3><small>Phone times · Choose up to 30. Check each sender and date.</small>
        ${skipped ? `<small class="warn">Skipped ${skipped} service or unsupported entries. Check date order if messages are missing.</small>` : ''}</div>
        <input type="search" id="find-export" placeholder="Filter messages or senders" aria-label="Filter messages or senders" autocomplete="off" spellcheck="false">
        <div class="row"><label class="only-selected"><input type="checkbox" id="only-selected" ${chosen ? 'checked' : ''}>Selected only</label>${option('restart', 'Start over')}</div>
        <div class="choices"></div>
        <div class="row paging">${option('prev', 'Previous')}<small></small>${option('next', 'Next')}</div>
        <div class="import-end">${alertBox}${option('review', 'Review', true)}</div>`);
      $('#find-export').value = term;
      renderChoices();
    }
    function updateCount() {
      const review = $('[data-step=review]');
      review.disabled = !selected.size;
      review.textContent = selected.size
        ? 'Review ' + countText(selected.size)
        : 'Select messages to review';
    }
    function renderChoices() {
      const needle = term.trim().toLowerCase();
      const matching = [];
      items.forEach((item, i) => {
        if (chosen && !selected.has(i)) return;
        if (
          !needle ||
          [item.sender, item.body, timeLabel(item.phone_time)].some((s) =>
            s.toLowerCase().includes(needle),
          )
        )
          matching.push(i);
      });
      offset = Math.min(offset, Math.max(0, Math.floor((matching.length - 1) / size) * size));
      $('.choices').innerHTML =
        matching
          .slice(offset, offset + size)
          .map(
            (i) =>
              `<label class="entry-choice"><input type="checkbox" data-index="${i}" ${selected.has(i) ? 'checked' : ''}>${describe(items[i])}</label>`,
          )
          .join('') || '<p>No matches. Try another filter.</p>';
      $('.paging').hidden = matching.length <= size;
      $('.paging small').textContent =
        `${offset + 1}–${Math.min(offset + size, matching.length)} of ${matching.length}`;
      $('[data-step=prev]').disabled = !offset;
      $('[data-step=next]').disabled = offset + size >= matching.length;
      updateCount();
    }
    function review() {
      if (!selected.size) return;
      step(`${context}<section><h3>Who can read this</h3><p class="audience">${safe(audience.join(', '))}</p>
      <small>Everyone with access to this account can see shared history, including future members.</small></section>
      <label>Message group (optional)<input id="batch-name" autocomplete="off" maxlength="100" placeholder="e.g. Pickup · NS-1042" value="${safe(group)}"></label>
      <div><h3>Review ${countText(selected.size)}</h3><small>Check every line. Times and senders come from the supplied text. Add up to 3 MB of images or PDFs in total.</small></div>
      <div class="choices">${rows()
        .map(
          (i) => `<div class="review-row">${describe(items[i])}
        ${uploads ? `<div class="attach-slot" data-file="${i}"></div>` : ''}</div>`,
        )
        .join('')}</div>
      <div class="import-end">${alertBox}<div class="row">${option('edit', 'Back')}${option('share', 'Share ' + countText(selected.size), true)}</div></div>`);
      if (uploads) rows().forEach(attachment);
    }
    function attachment(i) {
      const file = files.get(i);
      $('[data-file="' + i + '"]').innerHTML = file
        ? `<div class="row"><small>${safe(file.name)} · ${Math.ceil(file.size / 1024)} KB</small><button type="button" data-remove="${i}">Remove</button></div>`
        : `<label class="attach-file">+ Attach image or PDF<input aria-label="Attach to message ${i + 1}" type="file" data-attach="${i}" accept="image/jpeg,image/png,image/webp,application/pdf"></label>`;

      // Draw a local thumbnail without putting the file or an object URL in a request.
      if (file && /^image\/(png|jpeg|webp)$/i.test(file.type) && window.createImageBitmap) {
        const slot = $('[data-file="' + i + '"]');
        const canvas = document.createElement('canvas');
        canvas.hidden = true;
        canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-label', file.name + ' preview');
        slot.prepend(canvas);
        createImageBitmap(file)
          .then((bitmap) => {
            try {
              if (!canvas.isConnected) return;
              const scale = Math.min(1, 520 / bitmap.width, 300 / bitmap.height);
              canvas.width = Math.max(1, Math.round(bitmap.width * scale));
              canvas.height = Math.max(1, Math.round(bitmap.height * scale));
              canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
              canvas.hidden = false;
            } finally {
              bitmap.close();
            }
          })
          .catch(() => {
            if (canvas.isConnected) {
              files.delete(i);
              attachment(i);
              warn('Could not preview that image. Choose another file.');
            }
          });
      }
    }
    async function share() {
      if ($('.attach-slot canvas[hidden]'))
        throw new Error('Wait for the image preview, then check it before sharing.');
      const chosenItems = [];
      for (const i of rows()) {
        const item = { ...items[i] },
          file = files.get(i);
        if (file) {
          item.filename = file.name;
          item.file = await encode(file);
        }
        chosenItems.push(item);
      }
      if (root.isConnected) await onShare({ items: chosenItems, group: group.trim() || null });
    }
    root.addEventListener('submit', (e) => {
      e.preventDefault();
      e.stopPropagation();
    });
    root.addEventListener('input', (e) => {
      if (e.target.id === 'find-export') {
        term = e.target.value;
        offset = 0;
        renderChoices();
      }
      if (e.target.id === 'batch-name') group = e.target.value;
    });
    root.addEventListener('change', (e) => {
      const el = e.target;
      warn('');
      if (el.id === 'only-selected') {
        chosen = el.checked;
        offset = 0;
        renderChoices();
      }
      if (el.dataset.index !== undefined) {
        const i = +el.dataset.index;
        if (el.checked && selected.size >= 30) {
          el.checked = false;
          warn('Choose up to 30 messages at a time.');
          return;
        }
        if (el.checked) selected.add(i);
        else {
          selected.delete(i);
          files.delete(i);
        }
        if (chosen) renderChoices();
        else updateCount();
      }
      if (el.dataset.attach !== undefined && el.files.length) {
        const i = +el.dataset.attach,
          file = el.files[0];
        const used = [...files.values()].reduce((n, f) => n + f.size, 0);
        if (
          !file.size ||
          file.name.length > 100 ||
          used + file.size > 3 * 1024 ** 2 ||
          !/\.(pdf|jpe?g|png|webp)$/i.test(file.name)
        ) {
          warn(
            'Choose a PDF, JPEG, WebP or PNG. Keep names under 100 characters and all files within 3 MB.',
          );
        } else files.set(i, file);
        attachment(i);
      }
    });
    root.addEventListener('click', async (e) => {
      const button = e.target.closest('button');
      if (!button || pending) return;
      warn('');
      if (button.dataset.remove !== undefined) {
        const i = +button.dataset.remove;
        files.delete(i);
        attachment(i);
        return;
      }
      pending = true;
      root.inert = true;
      try {
        switch (button.dataset.step) {
          case 'preview':
            await preview();
            break;
          case 'restart':
            start();
            break;
          case 'prev':
          case 'next':
            offset += button.dataset.step === 'next' ? size : -size;
            renderChoices();
            $('#find-export').scrollIntoView({ block: 'start' });
            break;
          case 'review':
            review();
            break;
          case 'edit':
            selectView();
            break;
          case 'share':
            await share();
            break;
        }
      } catch (err) {
        if (root.isConnected) warn(err.message);
      } finally {
        pending = false;
        root.inert = false;
      }
    });
    start();
  }
  return { parse, mount, timeLabel };
})();
if (typeof module !== 'undefined') module.exports = SelaImport;
