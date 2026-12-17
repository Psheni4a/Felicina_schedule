import { rowsOf } from './planParser.js'

const months = 'январь февраль март апрель май июнь июль август сентябрь октябрь ноябрь декабрь'.split(' ')
const names = 'января февраля марта апреля мая июня июля августа сентября октября ноября декабря'.split(' ')
const weekdays = 'вс пн вт ср чт пт сб'.split(' ')
const clean = value => value.replace(/\s+/g, ' ').trim()
const unique = list => [...new Set(list)]
const joined = cell => clean(cell.map(p => p.text).join(' '))

function describeChange(before, after) {
  const reasons = []
  if (clean(before) !== before) reasons.push('нормализованы пробелы или переносы')
  const text = clean(before)
  if (text !== after) {
    if (text === after + '.') reasons.push('убрана точка в конце')
    else if ('«' + text === after) reasons.push('добавлена кавычка')
    else if (!text) reasons.push('выделено из общего абзаца')
    else reasons.push('изменён текст')
  }
  return reasons.join(', ')
}

export function parseDateLabel(value, period) {
  const text = clean(value).toLowerCase().replace(/\s*[-–—]\s*/g, '–')
  const week = text.split('–')
  if (week.length <= 2 && week.every(w => weekdays.includes(w))) {
    return { label: text, badges: week }
  }
  const match = text.match(/^([\d, –]+?)\s*([а-яё]+)?$/)
  const month = match?.[2] ? names.indexOf(match[2]) : period.month
  const invalid = { label: value, badges: [], warning: 'Проверьте дату' }
  if (!match || month < 0) return invalid
  const last = new Date(period.year, month + 1, 0).getDate()
  const days = new Set()
  for (const part of match[1].split(',')) {
    const range = part.trim().match(/^(\d{1,2})(?:–(\d{1,2}))?$/)
    if (!range) return invalid
    const a = Number(range[1]), b = Number(range[2] || range[1])
    if (!a || a > b || b > last) return invalid
    for (let d = a; d <= b; d++) days.add(d)
  }
  const sorted = [...days].sort((a, b) => a - b)
  const parts = []
  for (let i = 0; i < sorted.length; i++) {
    const start = sorted[i]
    while (sorted[i + 1] === sorted[i] + 1) i++
    parts.push(start === sorted[i] ? start : start + '–' + sorted[i])
  }
  return {
    days: sorted, month, label: parts.join(', ') + ' ' + names[month],
    badges: sorted.length === 1 ? [weekdays[new Date(period.year, month, sorted[0]).getDay()]] : [],
    warning: month !== period.month ? 'Месяц отличается от заголовка афиши' : ''
  }
}

function splitText(cell) {
  const lines = cell.map(p => p.text).filter(s => s.trim())
  const original = { title: lines[0] || '', subtitle: lines.slice(1).join('\n') }
  let title = clean(original.title), subtitle = clean(original.subtitle)
  const notes = []
  if (lines.length === 1) {
    const pair = title.match(/^(«[^»]+»)[.]?\s+(?:[–—-]\s*)?(.+)$/)
    if (pair) {
      title = pair[1]
      subtitle = pair[2]
      notes.push('Название и описание разделены по кавычкам')
    } else notes.push('Проверьте границу названия и описания')
  }
  title = title.replace(/»\.$/, '»')
  if (!title.includes('«') && title.endsWith('»')) {
    title = '«' + title
    notes.push('Добавлена открывающая кавычка')
  }
  if ((title.match(/«/g) || []).length !== (title.match(/»/g) || []).length)
    notes.push('Проверьте кавычки')
  if (/»\s+в рамках /i.test(title)) notes.push('Проверьте, где заканчивается название')
  subtitle = subtitle.replace(/\.$/, '')
  return { title, subtitle, original, notes }
}

function readTimes(value) {
  const text = value.replace(/\s*[-–—]\s*/g, '–')
  const times = text.split(/[,;\s]+/).filter(Boolean)
  if (!times.length || times.some(t => !/^(?:[01]?\d|2[0-3]):[0-5]\d(?:–(?:[01]?\d|2[0-3]):[0-5]\d)?$/.test(t)))
    return null
  return times.map(t => t.replace(/(^|–)(\d):/g, '$10$2:'))
}

export function parseMonth(xml) {
  const rows = rowsOf(xml, true)
  const header = rows.flat().map(joined).join(' ').toLowerCase()
    .match(new RegExp('(?:^|\\s)(' + months.join('|') + ')\\s+(\\d{4})'))
  if (!header) throw new Error('В таблице не найден месяц и год афиши')
  const period = { month: months.indexOf(header[1]), year: Number(header[2]), label: header[0].trim() }
  const sessions = new Map(), ages = new Map(), warnings = []
  rows.forEach((cells, index) => {
    const number = index + 1
    if (cells.length !== 4) {
      const text = cells.map(joined).join(' ').trim()
      if (text && !text.toLowerCase().includes(period.label)) warnings.push('Пропущена строка ' + number + ' — ' + text)
      return
    }
    const [date, time, source, age] = cells.map(joined)
    if (!date && !time && !source && !age) return
    const { title, subtitle, original, notes } = splitText(cells[2])
    const parsed = parseDateLabel(date, period)
    const times = readTimes(time)
    if (!times) notes.push('Проверьте время')
    if (!title || !age) notes.push('Проверьте название и возраст')
    if (!ages.has(title)) ages.set(title, new Set())
    ages.get(title).add(age)
    const identity = JSON.stringify([title, subtitle, age, parsed.month, parsed.days ? null : parsed.label,
      !times || !title || (!parsed.days && parsed.warning) ? number : null])
    const origin = { number, date, time, original, notes }
    // Сначала собираем все сеансы каждого дня, включая пересекающиеся диапазоны.
    for (const day of parsed.days || [null]) {
      const key = JSON.stringify([identity, day])
      if (!sessions.has(key)) sessions.set(key, {
        identity, day, parsed, title, subtitle, age, times: new Set(), sources: []
      })
      const session = sessions.get(key)
      for (const t of times || [time]) session.times.add(t)
      session.sources.push(origin)
    }
  })
  // Map сохраняет порядок первого появления в документе.
  const groups = new Map()
  for (const session of sessions.values()) {
    const { identity, day, parsed, title, subtitle, age, sources } = session
    const time = [...session.times].sort().join(', ')
    const key = JSON.stringify([identity, time])
    if (!groups.has(key)) groups.set(key, {
      title, subtitle, age, time, date: parsed.label, month: parsed.month, days: [], sources: new Set()
    })
    const group = groups.get(key)
    if (day !== null) group.days.push(day)
    for (const origin of sources) group.sources.add(origin)
  }
  const events = [...groups.values()].map(({ days, month, sources, ...event }, id) => {
    if (days.length) event.date = parseDateLabel(days.join(',') + ' ' + names[month], period).label
    const origins = [...sources].sort((a, b) => a.number - b.number)
    const notes = unique(origins.flatMap(o => o.notes))
    if (ages.get(event.title).size > 1) notes.push('У этого названия разные возрастные ограничения')
    const changes = {}
    for (const field of ['title', 'subtitle']) {
      const before = unique(origins.map(o => o.original[field]).filter(s => s !== event[field]))
      if (before.length) changes[field] = {
        before, after: event[field],
        reasons: before.map(text => describeChange(text, event[field]))
      }
    }
    return { ...event, id, origins, notes, changes }
  })
  if (!events.length) throw new Error('Нет мероприятий в таблице из четырёх столбцов')
  return { period, events, warnings }
}
