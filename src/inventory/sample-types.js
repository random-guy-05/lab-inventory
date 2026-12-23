export const presetItemTypes = ['Sample', 'Reagent', 'Cell line', 'Plasmid', 'Antibody', 'Primer'];
export const fieldKinds = ['text', 'number', 'date', 'checkbox', 'select'];

const label = (value) => typeof value === 'string' && value === value.trim() && value.length >= 1 && value.length <= 80;
const identifier = (value) => /^[a-z][a-z0-9_]{0,39}$/.test(value) && !['constructor', 'prototype'].includes(value);
const unique = (values) => values.length === new Set(values).size;

export function validItemTypes(types) {
  return Array.isArray(types) && types.length <= 100 &&
    types.every((type) => type && label(type.name) && Array.isArray(type.fields) && type.fields.length <= 40 &&
      type.fields.every((field) => field && typeof field.key === 'string' && identifier(field.key) && label(field.label) &&
        fieldKinds.includes(field.kind) && typeof field.required === 'boolean' &&
        (field.kind === 'select' ? Array.isArray(field.options) && field.options.length > 0 &&
          field.options.length <= 30 && field.options.every(label) && unique(field.options) : field.options === undefined)) &&
      unique(type.fields.map(({ key }) => key))) && unique(types.map(({ name }) => name.toLowerCase()));
}
export function itemTypeFields(types, name) {
  return types.find((type) => type.name.toLowerCase() === name?.toLowerCase())?.fields ?? [];
}
export function validDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value;
}
export function valueAccepted(field, value) {
  if (typeof value !== 'string' || value.length > 500) return false;
  if (value === '') return !field.required;
  if (field.kind === 'number') return /^-?(?:\d+(?:\.\d+)?|\.\d+)$/.test(value) && Number.isFinite(Number(value));
  if (field.kind === 'date') return validDate(value);
  if (field.kind === 'checkbox') return ['Yes', 'No'].includes(value);
  if (field.kind === 'select') return field.options.includes(value);
  return true;
}
