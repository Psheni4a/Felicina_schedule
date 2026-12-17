<script setup>
import { computed, ref } from 'vue'
import { readDocxXml } from '../src/planParser.js'
import { parseDateLabel, parseMonth } from '../src/monthParser.js'
import { openProject, saveProject } from '../src/monthProject.js'

const emit = defineEmits(['close', 'preview'])
const plan = ref(null)
const busy = ref(false)
const error = ref('')
const fields = { title: 'Название', subtitle: 'Описание' }
const rows = computed(() => (plan.value?.events || []).map(event => ({
  event, date: parseDateLabel(event.date, plan.value.period)
})))
const changed = computed(() => rows.value.filter(r => Object.keys(r.event.changes).length).length)
async function load(input) {
  const file = input.files[0]
  if (!file) return
  busy.value = true
  error.value = ''
  try {
    plan.value = /\.json$/i.test(file.name)
      ? openProject(await file.text())
      : { ...parseMonth(await readDocxXml(await file.arrayBuffer())), name: file.name }
  } catch (e) {
    error.value = 'Не удалось загрузить документ. ' + e.message
  } finally {
    busy.value = false
    input.value = ''
  }
}
function download() {
  const { year, month } = plan.value.period
  const blob = new Blob([saveProject(plan.value)], { type: 'application/json;charset=utf-8' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = `afisha-${year}-${String(month + 1).padStart(2, '0')}.json`
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
function preview() {
  emit('preview', rows.value.map(({ event, date }) => ({
    monthly: true, date, time: event.time, title: event.title,
    subtitle: [event.subtitle, event.age].filter(Boolean).join(', ')
  })), plan.value.period.label)
}
</script>

<template>
  <section class="editor" role="dialog" aria-label="План месяца">
    <header>
      <strong>План месяца</strong>
      <label>Открыть .docx или .json<input type="file" accept=".docx,.json" :disabled="busy" @change="load($event.target)" /></label>
      <button :disabled="busy || !plan" @click="download">Скачать проект</button>
      <button :disabled="busy || !rows.length" @click="preview">Предпросмотр</button>
      <button class="close" @click="emit('close')">Закрыть</button>
    </header>
    <p>Чтобы продолжить позже, скачайте проект и откройте его здесь в формате .json. Перед обновлением страницы или сменой файла сохраните правки. Для переноса строки используйте @.</p>
    <p v-if="busy">Чтение документа…</p>
    <p v-if="error" class="warning" role="alert">{{ error }}</p>
    <template v-if="plan">
      <p class="summary">{{ plan.name }} · {{ plan.period.label }} · Блоков на афише — {{ rows.length }} · С правками текста — {{ changed }}</p>
      <p v-for="warning in plan.warnings" :key="warning" class="warning">{{ warning }}</p>
      <table>
        <thead><tr><th>Дата и время</th><th>Название</th><th>Описание</th><th>Возраст</th><th>Проверка</th><th></th></tr></thead>
        <tbody>
          <tr v-for="({ event, date }, index) in rows" :key="event.id">
            <td>
              <textarea v-model="event.date" aria-label="Дата" rows="2"></textarea>
              <input v-model="event.time" aria-label="Время" />
              <p v-if="date.warning" class="warning">{{ date.warning }}</p>
            </td>
            <td v-for="(label, field) in fields" :key="field" :class="{ changed: event.changes[field] }">
              <textarea v-model="event[field]" :aria-label="label" rows="3"></textarea>
              <template v-if="event.changes[field]">
                <strong class="mark">{{ label }} · автоправка</strong>
                <div v-for="(before, i) in event.changes[field].before" :key="before">
                  <p class="mark">{{ event.changes[field].reasons[i] }}</p>
                  <p class="original">В Word — {{ before || 'нет отдельного абзаца' }}</p>
                </div>
                <p v-if="event[field] !== event.changes[field].after">После импорта — {{ event.changes[field].after }}</p>
              </template>
            </td>
            <td><input v-model="event.age" aria-label="Возраст" /></td>
            <td>
              <p v-for="note in event.notes" :key="note" class="warning">{{ note }}</p>
              <details>
                <summary>Строки Word ({{ event.origins.length }})</summary>
                <p v-for="o in event.origins" :key="o.number" class="original">№ {{ o.number }} · {{ o.date }} · {{ o.time }}<br>{{ o.original.title }}<br>{{ o.original.subtitle }}</p>
              </details>
            </td>
            <td><button class="remove" title="Убрать блок" @click="plan.events.splice(index, 1)">×</button></td>
          </tr>
        </tbody>
      </table>
    </template>
  </section>
</template>

<style scoped>
.editor { position: fixed; inset: 0; z-index: 2000; overflow: auto; background: white; padding: 0 24px 24px; font: 15px/1.45 Arial, sans-serif; }
header { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 16px 0; background: white; position: sticky; top: 0; z-index: 1; }
header strong { font: bold 18px Unbounded, sans-serif; }
button, label { background: #a2282b; color: white; padding: 9px 16px; border: none; border-radius: 7px; cursor: pointer; font: inherit; }
button:disabled { opacity: .5; cursor: default; }
label input { position: absolute; width: 1px; opacity: 0; }
label:focus-within { outline: 2px solid #211747; }
.close { margin-left: auto; }
.summary { margin: 12px 0; font-weight: bold; }
table { width: 100%; min-width: 930px; border-collapse: collapse; table-layout: fixed; }
th, td { padding: 8px; text-align: left; vertical-align: top; border-bottom: 1px solid #d9dada; overflow-wrap: anywhere; }
th:first-child { width: 16%; }
th:nth-child(4) { width: 64px; }
th:nth-child(5) { width: 18%; }
th:last-child { width: 35px; }
textarea, td input { box-sizing: border-box; width: 100%; padding: 6px; border: 1px solid #bbb; border-radius: 4px; font: inherit; resize: vertical; }
.changed { background: #fff5df; }
.mark { color: #824400; font-size: 13px; }
.original { white-space: pre-wrap; font-size: 13px; margin-bottom: 5px; }
.warning { color: #a2282b; font-weight: bold; }
summary { cursor: pointer; }
.remove { padding: 4px 10px; background: #eee; color: #333; }
</style>
