// Sorted in JS, not by the DB: Postgres orders by the database collation,
// which puts Č, Š, Ř, Ž after Z instead of following the Czech alphabet.
const czechCollator = new Intl.Collator("cs");

// Client.name is one field - the last word stands in for the surname
// ("Jana Nováková" -> "Nováková"). A one-word name ("Beránkovi") sorts by
// that word; a name without a surname ("Mami Třísků") just lands under its
// last word.
function surnameOf(name: string): string {
    const words = name.trim().split(/\s+/);
    return words[words.length - 1];
}

// By surname, then by the full name - first names of the same family stay
// in order ("Jana Nováková" before "Petra Nováková").
export function sortClientsBySurname<T extends { name: string }>(
    items: T[]
): T[] {
    return [...items].sort(
        (a, b) =>
            czechCollator.compare(surnameOf(a.name), surnameOf(b.name)) ||
            czechCollator.compare(a.name, b.name)
    );
}
