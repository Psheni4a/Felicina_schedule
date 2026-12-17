import test from 'node:test'
import assert from 'node:assert/strict'
import { parseDateLabel, parseMonth } from '../src/monthParser.js'

const row = (...cells) => '<w:tr>' + cells.map(c => '<w:tc>' + [c].flat().map(
  p => '<w:p><w:r><w:t>' + p + '</w:t></w:r></w:p>'
).join('') + '</w:tc>').join('') + '</w:tr>'
const plan = (...entries) => parseMonth(row('', 'Январь 2027 год') + entries.map(
  ([date, time, text = ['«Игра»', 'Описание.'], age = '6+']) => row(date, time, text, age)
).join(''))

test('Сеансы объединяются до дат, порядок задаёт первое появление', () => {
  const { events } = plan(['2 января', '13:00'], ['3 января', '12:00'], ['2 января', '11:00'],
    ['6–8 января', '11:00'], ['10 января', '11:00'], ['7 января', '11:00'])
  assert.deepEqual(events.map(e => [e.date, e.time]), [
    ['2 января', '11:00, 13:00'], ['3 января', '12:00'], ['6–8, 10 января', '11:00']
  ])
  assert.equal(events[2].origins.length, 3)
})

test('У разных возрастов и описаний отдельные блоки', () => {
  const { events } = plan(['2 января', '12:00'], ['3 января', '12:00', undefined, '12+'],
    ['4 января', '12:00', ['«Игра»', 'Другое']])
  assert.equal(events.length, 3)
  assert.ok(events.every(e => e.notes.some(n => n.includes('возраст'))))
})

test('Сохраняются исходные варианты текста и результат автоправки', () => {
  const { events: [e] } = plan(['2 января', '12:00', ['Игра»', 'Описание.']],
    ['3 января', '12:00', '«Игра». Описание.'])
  assert.deepEqual(e.changes.title.before, ['Игра»', '«Игра». Описание.'])
  assert.equal(e.changes.subtitle.after, 'Описание')
  e.title = 'Новое'
  assert.equal(e.changes.title.after, '«Игра»')
  assert.equal(e.origins.length, 2)
  assert.deepEqual(plan(['2 января', '12:00', ['«Тест»', 'Без изменений']]).events[0].changes, {})
})

test('Дни недели, интервалы, ошибочный месяц и невозможная дата', () => {
  const { period, events } = plan(['Вт-пт', '11:00-16:00'], ['1 декабря', '9:00 15:00'])
  assert.equal(events[0].time, '11:00–16:00')
  assert.deepEqual(parseDateLabel(events[0].date, period).badges, ['вт', 'пт'])
  assert.equal(events[1].time, '09:00, 15:00')
  assert.ok(parseDateLabel(events[1].date, period).warning)
  assert.ok(parseDateLabel('31 февраля', period).warning)
  assert.deepEqual(parseDateLabel('2 января', period).badges, ['сб'])
  assert.deepEqual(parseDateLabel('2,9 января', period).badges, [])
})
