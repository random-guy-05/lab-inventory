import { fieldKinds, validItemTypes } from './sample-types.js';

const kindLabels = { text: 'Text', number: 'Number', date: 'Date', checkbox: 'Yes / no', select: 'Dropdown' };
export function openSampleTypes({ $, escape, types, showForm, save, editable }) {
  const dialog = $('#dialog');
  dialog.innerHTML = '<h2>Item types</h2><p>Define reusable fields for freezer samples.</p>' +
    (types.length ? '<ul class="item-type-list">' + types.map((item, index) => '<li><b>' + escape(item.name) + '</b>' +
      '<span>' + item.fields.length + ' fields</span>' + (editable ?
        '<button class="text-button" data-edit-type="' + index + '">Edit</button>' : '') + '</li>').join('') + '</ul>' :
      '<p class="muted">No custom item types yet.</p>') +
    '<form method="dialog" class="dialog-actions"><button class="secondary">Close</button>' +
    (editable ? '<button type="button" class="primary" id="new-item-type">New item type</button>' : '') + '</form>';
  if ($('#new-item-type')) $('#new-item-type').onclick = () => edit();
  dialog.querySelectorAll('[data-edit-type]').forEach((button) => {
    button.onclick = () => edit(Number(button.dataset.editType));
  });
  dialog.showModal();
  function edit(index) {
    const existing = types[index];
    dialog.close();
    showForm(existing ? 'Edit item type' : 'New item type',
      '<label>Type name<input name="name" maxlength="80" required value="' + escape(existing?.name) + '"' +
      (existing ? ' readonly' : '') + '></label><div id="sample-type-fields"></div>' +
      '<button type="button" class="subtle" id="add-type-field">＋ Add field</button>',
      'Save item type', (form) => {
        const name = form.get('name').trim();
        const labels = form.getAll('field-label');
        const keys = form.getAll('field-key');
        const kinds = form.getAll('field-kind');
        const required = form.getAll('field-required');
        const options = form.getAll('field-options');
        const fields = labels.map((label, offset) => {
          const key = keys[offset] || label.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 34);
          return { key, label: label.trim(), kind: kinds[offset], required: required[offset] === 'yes',
            ...(kinds[offset] === 'select' ? { options: options[offset].split('\n').map((choice) => choice.trim()).filter(Boolean) } : {}) };
        });
        const updated = existing ? types.map((type, position) => position === index ? { name, fields } : type) : [...types, { name, fields }];
        if (!validItemTypes(updated)) return 'Use unique type and field names, and enter at least one choice for each dropdown.';
        return save(updated, 'Saved item type ' + name);
      });
    function append(field = {}) {
      const row = document.createElement('fieldset');
      row.className = 'item-type-field';
      row.innerHTML = '<legend>Custom field</legend><input type="hidden" name="field-key" value="' + escape(field.key) + '">' +
        '<label>Field name<input name="field-label" required maxlength="80" value="' + escape(field.label) + '"></label>' +
        '<div class="table-actions"><label>Field kind<select name="field-kind">' + fieldKinds.map((kind) =>
          '<option value="' + kind + '"' + (kind === field.kind ? ' selected' : '') + '>' + kindLabels[kind] + '</option>').join('') +
        '</select></label><label>Required<select name="field-required"><option value="no">No</option>' +
        '<option value="yes"' + (field.required ? ' selected' : '') + '>Yes</option></select></label></div>' +
        '<label class="field-option-list">Choices (one per line)<textarea name="field-options" maxlength="2500">' +
        escape(field.options?.join('\n')) + '</textarea></label><button type="button" class="text-button">Remove field</button>';
      const kind = row.querySelector('[name=field-kind]');
      kind.onchange = () => { row.querySelector('.field-option-list').hidden = kind.value !== 'select'; };
      kind.onchange();
      row.querySelector('button').onclick = () => row.remove();
      $('#sample-type-fields').append(row);
      return row;
    }
    existing?.fields.forEach(append);
    $('#add-type-field').onclick = () => append().querySelector('[name=field-label]').focus();
  }
}
