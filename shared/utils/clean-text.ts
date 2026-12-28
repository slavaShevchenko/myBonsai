// Удаляем невидимые вставки из редактора, сохраняя пробелы, табуляцию и разметку.
// Joiner внутри эмодзи и письменностей со связным письмом может быть значимым.
const invisible = /[\u00ad\u061c\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f\ufeff]/gu
const strayJoiner = /(?<![\p{Extended_Pictographic}\p{Emoji_Modifier}\ufe0f\p{Script=Arabic}\p{Script=Devanagari}])[\u200c\u200d]/gu
const straySelector = /(?<!\p{Script=Han})[\ufe00-\ufe0d]|(?<![\p{Extended_Pictographic}\p{Script=Han}])[\ufe0e\ufe0f](?!\u20e3)/gu

export function cleanText(text: string): string {
  return text.replace(invisible, '').replace(straySelector, '').replace(strayJoiner, '')
}
