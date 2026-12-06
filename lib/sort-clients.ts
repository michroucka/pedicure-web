// Sorted in JS, not by the DB: Postgres orders by the database collation,
// which puts Č, Š, Ř, Ž after Z instead of following the Czech alphabet.
const czechCollator = new Intl.Collator("cs");

export function sortByCzechName<T extends { name: string }>(items: T[]): T[] {
    return [...items].sort((a, b) => czechCollator.compare(a.name, b.name));
}
