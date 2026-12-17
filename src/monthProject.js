const format = 'felicina-month'
const version = 1

export function saveProject(plan) {
  return JSON.stringify({ format, version, plan }, null, 2)
}

const strings = list => Array.isArray(list) && list.every(s => typeof s === 'string')
const textFields = (obj, ...keys) => keys.every(key => typeof obj?.[key] === 'string')
const record = obj => obj !== null && typeof obj === 'object' && !Array.isArray(obj)

function validEvent(row) {
  return Number.isInteger(row?.id) && textFields(row, 'date', 'time', 'title', 'subtitle', 'age') &&
    strings(row.notes) && Array.isArray(row.origins) && row.origins.length > 0 &&
    row.origins.every(o => Number.isInteger(o?.number) && textFields(o, 'date', 'time') &&
      textFields(o.original, 'title', 'subtitle') && strings(o.notes)) &&
    record(row.changes) && Object.entries(row.changes).every(([key, change]) =>
      ['title', 'subtitle'].includes(key) && textFields(change, 'after') &&
      strings(change.before) && strings(change.reasons) && change.before.length === change.reasons.length)
}

export function openProject(text) {
  let data
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch {
    throw new Error('Не удалось прочитать JSON. Проверьте файл проекта.')
  }
  if (data?.format !== format) throw new Error('Выберите проект из «Плана месяца».')
  if (data.version !== version) throw new Error('Эта версия файла проекта не поддерживается.')
  const plan = data.plan
  const p = plan?.period
  if (!textFields(plan, 'name') || !textFields(p, 'label') ||
      !Number.isInteger(p.month) || p.month < 0 || p.month > 11 ||
      !Number.isInteger(p.year) || !strings(plan.warnings) ||
      !Array.isArray(plan.events) || !plan.events.every(validEvent) ||
      new Set(plan.events.map(row => row.id)).size !== plan.events.length) {
    throw new Error('Данные проекта неполные или повреждены.')
  }
  return plan
}
