<template>
  <li :style="{ backgroundColor: rowColor }">
    <div v-if="event.monthly" class="dates">
      <template v-for="(day, i) in event.date.badges" :key="i">
        <span v-if="i">–</span>
        <span class="badge">{{ day }}</span>
      </template>
      <span class="when">
        <template v-if="event.date.badges.length !== 2">{{ event.date.label }}<br></template>
        {{ event.time }}
      </span>
    </div>
    <template v-else>
      <p>{{ getDow(event.dateISO) }}</p>
      <p>{{ formatDateShort(event.dateISO) }}<br />{{ event.time }}</p>
    </template>
    <div v-if="event.monthly" class="monthly-text">
      <p>{{ event.title.replaceAll('@', '\n') }}</p>
      <p>{{ event.subtitle.replaceAll('@', '\n') }}</p>
    </div>
    <div v-else>
        <p v-html="formatText(event.title)"></p>
        <p v-html="formatText(event.subtitle)"></p>
    </div>
  </li>
</template>

<script>
export default {
  props: {
    event: {
      type: Object,
      required: true
    },
    index: {
      type: Number,
      required: true
    },
    rowCount: {
      type: Number,
      required: true
    }
  },
  computed: {
    rowColor() {
      const row = this.index % this.rowCount
      return row % 2 === 0 ? 'white' : '#d9dada'
    }
  },
  methods: {
    getDow(dateISO) {
      const [day, month, year] = dateISO.split('.').map(Number)
      const date = new Date(year, month - 1, day)
      return date.toLocaleDateString('ru-RU', { weekday: 'short' })
    },
    formatDateShort(dateISO) {
      const [day, month, year] = dateISO.split('.').map(Number)
      const date = new Date(year, month - 1, day)
      return date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })
    },
    formatText(text) {
      return text.replace(/@/g, '<br />')
    }
  }
}
</script>

<style scoped>
li {
  box-sizing: border-box;
  display: flex;
  flex-basis: 6.3em;
  padding-left: 40px;
  padding-top: 0.7em;
}
li > p {
  display: block;
  font-weight: bold;
}
li > p:nth-child(1), .badge {
  font-size: 1.2em;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2em;
  height: 2em;
  background-color: #a2282b;
  text-align: center;
  border-radius: 50%;
  margin-right: 20px;
  min-width: 2em;
  min-height: 2em;
  color: white;
  text-transform: uppercase;
  font-weight: 500;
  padding: 0.3em;
}
li > .dates {
  flex: 0 0 13em;
  display: flex;
  gap: .3em;
  align-items: flex-start;
  font-weight: bold;
  line-height: 1.35;
}
.dates .badge { margin-right: 0; }
.monthly-text { white-space: pre-line; overflow-wrap: anywhere; }
li > p:nth-child(2) {
  padding-right: 20px;
  min-width: 8.1em;
  max-width: min-content;
  line-height: 1.4;
}
li > div {
  display: block;
  padding-bottom: 15px;
  padding-right: 20px;
  min-width: 8em;
  min-height: 68px;
}
li > div > p:nth-child(1) {
  font-weight: bold;
}
li > div > p:nth-child(2) {
  font-weight: normal;
}
ul > li:nth-child(odd) {
  background-color: white;
}

ul > li:nth-child(even) {
  background-color: #d9dada;
}
</style>
