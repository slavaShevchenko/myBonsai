export function slugify(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function makeUniqueSlug(title: string, id: string, existingSlugs: Set<string>): string {
  const base = slugify(title)
  if (!existingSlugs.has(base)) {
    existingSlugs.add(base)
    return base
  }

  // Дискриминатор — последние 4 символа sys.id: он принадлежит самой записи, поэтому URL
  // не меняется ни при удалении других деревьев, ни при добавлении новых (порядковый номер
  // в группе сдвинул бы все последующие слаги). Кто получает чистый slug — детерминированно:
  // в fetchBonsaisRaw задан order: ['sys.createdAt'], выигрывает самая старая запись.
  // Совпадение последних 4 символов у двух записей с одинаковым title на живых данных
  // не встречается (проверено), поэтому дополнительной проверки на коллизию нет.
  const suffix = id.slice(-4)
  const unique = `${base}-${suffix}`
  existingSlugs.add(unique)
  return unique
}
