import { badRequest } from '../lib/errors.js';

const NUMBER_PATTERN = /^-?\d+(\.\d+)?$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DATETIME_PATTERN = /^(\d{4}-\d{2}-\d{2})T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TRUE_VALUES = ['true', 'on', '1', 'yes'];

function isRealDate(text) {
  if (!DATE_PATTERN.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

const isEmpty = (raw) => raw === undefined || raw === null || (typeof raw === 'string' && raw.trim() === '');

function checkArray(label, rule, raw) {
  const list = isEmpty(raw) ? [] : (Array.isArray(raw) ? raw : [raw]);
  if (list.some((item) => typeof item !== 'string')) return { error: `${label} has invalid items` };
  const items = list.map((item) => item.trim()).filter(Boolean);
  if (rule.required && items.length === 0) return { error: `${label} is required` };
  if (rule.min !== undefined && items.length < rule.min) return { error: `${label} needs at least ${rule.min} item(s)` };
  if (rule.max !== undefined && items.length > rule.max) return { error: `${label} accepts at most ${rule.max} item(s)` };
  if (rule.of) {
    const bad = items.find((item) => !rule.of.includes(item));
    if (bad !== undefined) return { error: `${label} must contain only: ${rule.of.join(', ')}` };
  }
  return { value: items };
}

function checkStrictBoolean(label, rule, raw) {
  if (isEmpty(raw)) return rule.required ? { error: `${label} is required` } : { value: rule.default };
  if (raw === true || raw === 'true') return { value: true };
  if (raw === false || raw === 'false') return { value: false };
  return { error: `${label} must be true or false` };
}

function checkField(name, rule, raw) {
  const label = rule.label ?? name;

  if (rule.type === 'boolean') {
    if (rule.strict) return checkStrictBoolean(label, rule, raw);
    return { value: TRUE_VALUES.includes(String(raw).toLowerCase()) };
  }
  if (rule.type === 'array') return checkArray(label, rule, raw);

  if (isEmpty(raw)) {
    if (rule.required) return { error: `${label} is required` };
    return { value: rule.default };
  }
  const isNumeric = rule.type === 'number' || rule.type === 'integer';
  if (typeof raw !== 'string' && !(isNumeric && typeof raw === 'number')) {
    return { error: `${label} must be a single ${isNumeric ? 'number' : 'text value'}` };
  }
  const text = String(raw).trim();

  switch (rule.type) {
    case 'string': {
      if (rule.min !== undefined && text.length < rule.min) return { error: `${label} must be at least ${rule.min} characters` };
      if (rule.max !== undefined && text.length > rule.max) return { error: `${label} must be at most ${rule.max} characters` };
      return { value: text };
    }
    case 'number':
    case 'integer': {
      if (!NUMBER_PATTERN.test(text)) return { error: `${label} must be ${rule.type === 'integer' ? 'a whole number' : 'a number'}` };
      const number = Number(text);
      if (rule.type === 'integer' && !Number.isInteger(number)) return { error: `${label} must be a whole number` };
      if (rule.min !== undefined && number < rule.min) return { error: `${label} must be at least ${rule.min}` };
      if (rule.max !== undefined && number > rule.max) return { error: `${label} must be at most ${rule.max}` };
      return { value: number };
    }
    case 'date': {
      if (!isRealDate(text)) return { error: `${label} must be a date in YYYY-MM-DD format` };
      if (rule.min !== undefined && text < rule.min) return { error: `${label} must not be before ${rule.min}` };
      if (rule.max !== undefined && text > rule.max) return { error: `${label} must not be after ${rule.max}` };
      return { value: text };
    }
    case 'datetime': {
      const match = DATETIME_PATTERN.exec(text);
      const date = new Date(text);
      if (!match || !isRealDate(match[1]) || Number.isNaN(date.getTime())) {
        return { error: `${label} must be an ISO date and time with a time zone, for example 2027-02-15T10:00:00+05:00` };
      }
      return { value: date };
    }
    case 'email': {
      if (text.length > 254 || !EMAIL_PATTERN.test(text)) return { error: `${label} must be a valid email address` };
      return { value: text.toLowerCase() };
    }
    case 'enum': {
      if (!rule.values.includes(text)) return { error: `${label} must be one of: ${rule.values.join(', ')}` };
      return { value: text };
    }
    default:
      throw new TypeError(`Unknown schema type "${rule.type}" for field "${name}"`);
  }
}

export function checkSchema(schema, input = {}) {
  const values = {};
  const errors = {};
  const echo = {};
  for (const [name, rule] of Object.entries(schema)) {
    const raw = input[name];
    const { value, error } = checkField(name, rule, raw);
    if (error) {
      errors[name] = error;
      echo[name] = raw;
    } else {
      if (value !== undefined) values[name] = value;
      echo[name] = value ?? raw ?? '';
    }
  }
  return { values, errors, echo };
}

export function validate(schema, { source = 'body', view } = {}) {
  return (req, res, next) => {
    const { values, errors, echo } = checkSchema(schema, req[source]);
    if (view) {
      req.formView = view;
      req.formValues = echo;
    }
    const fieldNames = Object.keys(errors);
    if (fieldNames.length > 0) {
      const message = fieldNames.length === 1 ? errors[fieldNames[0]] : `${fieldNames.length} fields are invalid`;
      return next(badRequest(message, { fields: errors, values: echo }));
    }
    req.valid = { ...req.valid, [source]: values };
    next();
  };
}
