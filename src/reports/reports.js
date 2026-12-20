import { nextReportSigner, reportStages } from './report-signoffs.js';
import { cleanNotebookHtml } from '../notebook/notebook-content.js';
import { emptyArt } from '../../illustrations.js';

const limit = 20;

export function createReports({ $, escape, icon, state, notebook, commit, render, showForm, uuid, author, editable, signers, notify }) {
  let draft = null;
  let active = '';
  let step = 1;
  let folder = '*';

  const list = () => state().reports ?? [];
  const activeReport = () => list().find((item) => item.id === active);
  const docs = () => notebook().documents.filter((item) => !item.deleted);
  function reset() {
    draft = null;
    active = '';
    step = 1;
    folder = '*';
  }
  function start() {
    draft = { title: 'Untitled report', entries: [], date: new Date().toISOString(), author: author() };
    active = '';
    step = 1;
    folder = '*';
    render();
  }
  function title() { return draft?.title ?? activeReport()?.title ?? ''; }
  function draw() {
    if (!draft && !activeReport()) {
      $('#view').innerHTML = indexView();
      if ($('#new-report')) $('#new-report').onclick = start;
      document.querySelectorAll('[data-report-open]').forEach((button) => {
        button.onclick = () => { active = button.dataset.reportOpen; render(); };
      });
      return;
    }
    const saved = activeReport();
    const content = saved ? review(saved, true) : step === 1 ? selectDocuments() : step === 2 ? customize() : review(draft);
    $('#view').innerHTML = `<div class="reports-workspace">
      <div class="report-toolbar">
        <button class="row-button" id="report-back"><span aria-hidden="true">←</span> ${escape(title())}</button>
        <ol class="report-steps" aria-label="Report steps">${['Select documents', 'Arrange contents', 'Preview'].map((name, index) =>
          '<li class="' + (saved || step >= index + 1 ? 'done' : '') + '"' + (!saved && step === index + 1 ? ' aria-current="step"' : '') + '><b>' +
          (saved || step > index + 1 ? '✓' : index + 1) + '</b><span>' + name + '</span></li>').join('')}</ol>
        <div class="table-actions">${saved ?
          '<button class="subtle" id="report-download">Download HTML</button><button class="primary" id="report-print">Print / Save PDF</button>' :
          step === 1 ? '<button class="primary" id="report-next" ' + (draft.entries.length ? '' : 'disabled') + '>Next: Arrange contents</button>' :
          step === 2 ? '<button class="primary" id="report-next">Generate report</button>' :
          '<button class="primary" id="report-finalize">Finalize report</button>'}
        </div>
      </div>
      ${content}
    </div>`;
    $('#report-back').onclick = () => {
      if (draft && step > 1) step--;
      else reset();
      render();
    };
    if (saved) {
      $('#report-download').onclick = () => download(saved);
      $('#report-print').onclick = () => window.print();
      if ($('#sign-report')) $('#sign-report').onclick = () => sign(saved);
    } else if (step === 1) wireSelect();
    else if (step === 2) wireCustomize();
    else $('#report-finalize').onclick = finalize;
  }
  function indexView() {
    return `<section class="report-list"><div class="page-heading"><h1>Reports</h1>
      ${editable() ? '<button class="primary" id="new-report">' + icon('plus') + ' New report</button>' : ''}</div>
      ${list().length ? `<table class="list-table"><thead><tr><th>Name</th><th>Created by</th><th>Created on</th><th>Documents</th></tr></thead>
      <tbody>${list().map((report) => `<tr><td><button class="row-button" data-report-open="${escape(report.id)}">
      ${icon('document')} ${escape(report.title)}</button></td><td>${escape(report.author)}</td><td>${escape(report.date.slice(0, 10))}</td>
      <td>${report.entries.length}</td></tr>`).join('')}</tbody></table>` : '<div class="empty-state">' + emptyArt('document') + '<h2>No reports yet</h2><p>Combine notebook entries into a report, collect sign-offs, and export it as a PDF.</p></div>'}</section>`;
  }
  function selectDocuments() {
    const data = notebook();
    const visible = docs().filter((item) => folder === '*' || item.folder === folder);
    const options = [['*', 'All documents'], ...data.folders.map((item) => [item.id, item.name])];
    return `<div class="report-selection">
      <p>Select up to ${limit} notebook documents <b id="report-selection-count">(${draft.entries.length} selected)</b></p>
      <div class="report-picker"><nav aria-label="Notebook folders"><strong>Notebook</strong>
        ${options.map(([id, name]) => '<button data-report-folder="' + escape(id) + '" aria-pressed="' + (folder === id) +
          '">' + icon('folder') + escape(name) + '</button>').join('')}</nav>
        <div class="report-source-table"><table class="list-table"><thead><tr><th></th><th>Name</th><th>Last modified on</th><th></th></tr></thead>
        <tbody>${visible.map((item) => `<tr><td><input type="checkbox" data-report-doc="${escape(item.id)}" aria-label="Select ${escape(item.title)}"
          ${draft.entries.some((entry) => entry.id === item.id) ? 'checked' : ''}></td>
          <td>${icon('document')} ${escape(item.title)}</td><td>${escape(item.updated)}</td>
          <td><button class="text-button" data-report-doc-preview="${escape(item.id)}">Preview</button></td></tr>`).join('')}</tbody></table>
        ${visible.length ? '' : '<p class="muted">No documents in this folder.</p>'}</div></div>
      </div>`;
  }
  function wireSelect() {
    $('#report-next').onclick = () => { step = 2; render(); };
    document.querySelectorAll('[data-report-folder]').forEach((button) => {
      button.onclick = () => { folder = button.dataset.reportFolder; render(); };
    });
    document.querySelectorAll('[data-report-doc]').forEach((input) => {
      input.onchange = () => {
        const document = docs().find((item) => item.id === input.dataset.reportDoc);
        if (!document) return;
        if (input.checked && draft.entries.length < limit) {
          draft.entries.push({ id: document.id, title: document.title, body: document.body, files: document.files ?? [] });
        } else if (!input.checked) draft.entries = draft.entries.filter((item) => item.id !== document.id);
        else input.checked = false;
        $('#report-selection-count').textContent = '(' + draft.entries.length + ' selected)';
        $('#report-next').disabled = !draft.entries.length;
      };
    });
    document.querySelectorAll('[data-report-doc-preview]').forEach((button) => {
      button.onclick = () => {
        const document = docs().find((item) => item.id === button.dataset.reportDoc);
        if (!document) return;
        const dialog = $('#dialog');
        dialog.innerHTML = '<h2>' + escape(document.title) + '</h2><article class="notebook-body">' +
          cleanNotebookHtml(document.body) + '</article><form method="dialog"><div class="dialog-actions">' +
          '<button class="secondary">Close</button></div></form>';
        dialog.showModal();
      };
    });
  }
  function customize() {
    return `<section class="report-customize">
      <h1>Customize table of contents</h1>
      <label>Report name<input id="report-title" value="${escape(draft.title)}" maxlength="160" required></label>
      <ol>${draft.entries.map((item, index) => `<li><label><span class="report-label">Section ${index + 1}</span>
        <input data-report-name="${index}" value="${escape(item.title)}" maxlength="160" required></label>
        <button class="subtle" data-report-move="${index}" data-offset="-1" aria-label="Move section ${index + 1} up" ${index === 0 ? 'disabled' : ''}>↑</button>
        <button class="subtle" data-report-move="${index}" data-offset="1" aria-label="Move section ${index + 1} down"
        ${index === draft.entries.length - 1 ? 'disabled' : ''}>↓</button></li>`).join('')}</ol></section>`;
  }
  function wireCustomize() {
    $('#report-title').oninput = (event) => { draft.title = event.target.value; };
    document.querySelectorAll('[data-report-name]').forEach((input) => {
      input.oninput = () => { draft.entries[Number(input.dataset.reportName)].title = input.value; };
    });
    document.querySelectorAll('[data-report-move]').forEach((button) => {
      button.onclick = () => {
        const from = Number(button.dataset.reportMove);
        const to = from + Number(button.dataset.offset);
        if (!draft.entries[to]) return;
        [draft.entries[from], draft.entries[to]] = [draft.entries[to], draft.entries[from]];
        render();
      };
    });
    $('#report-next').onclick = () => {
      const blank = $('#report-title').value.trim() ? Array.from(document.querySelectorAll('[data-report-name]'))
        .find((input) => !input.value.trim()) : $('#report-title');
      if (blank) {
        blank.value = '';
        blank.reportValidity();
        return;
      }
      draft.title = draft.title.trim();
      draft.entries.forEach((entry) => { entry.title = entry.title.trim(); });
      step = 3;
      render();
    };
  }
  function pages(report) {
    return `<section class="report-page report-cover"><h1>${escape(report.title)}</h1>
      <p>Created ${escape(report.date.slice(0, 10))} · ${escape(report.author)}</p>
      ${report.signoffs?.length ? '<h2>Sign-offs</h2><ul>' + report.signoffs.map((entry) =>
        '<li>' + escape(entry.role + ' · ' + entry.member + ' · ' + entry.date) + '</li>').join('') + '</ul>' : ''}
      <h2>Table of contents</h2>
      <ol>${report.entries.map((entry, index) => '<li><a href="#report-page-' + (index + 1) + '">' + escape(entry.title) + '</a></li>').join('')}</ol></section>
      ${report.entries.map((entry, index) => '<section class="report-page" id="report-page-' + (index + 1) +
        '"><h1>' + escape(entry.title) + '</h1><div class="notebook-body">' + cleanNotebookHtml(entry.body) + '</div>' +
        (entry.files?.length ? '<h2>Attachments</h2><ul>' + entry.files.map((file) =>
          '<li><a download="' + escape(file.name) + '" href="' + escape(file.data) + '">' + escape(file.name) + '</a></li>').join('') + '</ul>' : '') +
        '</section>').join('')}`;
  }
  function review(report, finalized = false) {
    const next = nextReportSigner(report);
    const stages = finalized ? '<div class="report-review-status" aria-label="Report sign-offs">' +
      reportStages(report).map(({ role, member }, index) => {
        const signed = report.signoffs?.[index];
        return '<div><b>' + escape(role) + '</b> ' + escape(member) + ' · ' +
          escape(signed ? 'Signed ' + new Date(signed.date).toLocaleString() : 'Awaiting sign-off') + '</div>';
      }).join('') + (editable() && next?.member === author() ?
        '<button class="primary" id="sign-report">Sign as ' + escape(next.role.toLowerCase()) + '</button>' : '') + '</div>' : '';
    return '<section class="report-preview" aria-label="Report preview"><h1>Preview: ' + escape(report.title) +
      '</h1>' + stages + '<div class="report-pages">' + pages(report) + '</div></section>';
  }
  async function finalize() {
    if ($('#report-finalize')) $('#report-finalize').disabled = true;
    const activeDraft = draft;
    let members;
    try {
      members = (await signers()).filter((name) => name !== author());
    } catch (error) {
      if ($('#report-finalize')) $('#report-finalize').disabled = false;
      return notify(error.message);
    }
    if (activeDraft !== draft || !$('#report-finalize')) return;
    $('#report-finalize').disabled = false;
    const options = '<option value="">None</option>' + members.map((name) =>
      '<option value="' + escape(name) + '">' + escape(name) + '</option>').join('');
    const assignments = members.length ? '<label for="report-reviewer">Reviewer</label><select id="report-reviewer" name="reviewer">' + options +
      '</select><label for="report-approver">Approver</label><select id="report-approver" name="approver">' + options + '</select>' : '';
    showForm('Finalize report', '<p>Save a report snapshot containing ' + draft.entries.length +
      ' selected documents?</p>' + assignments, 'Finalize', async (form) => {
      const reviewer = form.get('reviewer') || '';
      const approver = form.get('approver') || '';
      if (approver && !reviewer) return 'Assign a reviewer before assigning an approver.';
      if (reviewer && reviewer === approver) return 'Choose different members for reviewer and approver.';
      const report = { ...draft, id: uuid(), review: { reviewer, approver }, signoffs: [] };
      const error = await commit({ ...state(), reports: [report, ...list()] }, 'Finalized report ' + report.title);
      if (!error) {
        reset();
        active = report.id;
        render();
      }
      return error;
    });
  }
  function sign(report) {
    const next = nextReportSigner(report);
    if (!next || next.member !== author()) return;
    const label = 'Sign as ' + next.role.toLowerCase();
    showForm(label, '<p>Record your name and time on the finalized report ' + escape(report.title) + '.</p>', 'Sign report', () => {
      const signature = { ...next, date: new Date().toISOString() };
      return commit({ ...state(), reports: list().map((entry) => entry.id === report.id ?
        { ...entry, signoffs: [...(entry.signoffs ?? []), signature] } : entry) }, next.role + ' signed ' + report.title);
    });
  }
  function download(report) {
    const content = '<!doctype html><meta charset="utf-8"><title>' + escape(report.title) + '</title>' +
      '<style>body{font:15px system-ui;max-width:760px;margin:24px auto;padding:0 18px}table{width:100%;border-collapse:collapse}td,th{border:1px solid #ccd0d8;padding:6px;text-align:left}@media print{.report-page+.report-page{break-before:page}}</style>' +
      pages(report);
    const url = URL.createObjectURL(new Blob([content], { type: 'text/html;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = (report.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'report') + '.html';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return { reset, render: draw, start, title };
}
