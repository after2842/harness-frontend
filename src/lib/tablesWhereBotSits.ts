export function tablesWhereBotSits<T extends { botIds: string[]; title: string }>(
  tables: T[],
  botId: string,
): T[] {
  return tables.filter((table) => table.botIds.includes(botId))
}
