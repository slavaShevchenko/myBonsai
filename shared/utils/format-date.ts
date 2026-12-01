const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

// Дата публикации статьи. Форматирование руками, а не Intl: результат обязан
// совпадать на сервере и в браузере, иначе SSR-HTML расходится с гидратацией.
// UTC намеренно — Contentful отдаёт даты в UTC, и локальная таймзона пользователя
// не должна сдвигать день публикации.
export function formatLongDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''

  const month = MONTHS[date.getUTCMonth()] ?? ''
  return `${date.getUTCDate()} ${month} ${date.getUTCFullYear()}`
}
