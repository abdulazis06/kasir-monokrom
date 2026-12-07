export interface QuickNoteChip {
  label: string;
  /** Optional exclusive group: selecting one chip replaces any other chip in the same group */
  group?: string;
}

/**
 * Returns contextual quick-note chips tailored to the menu item's name, description, and category.
 * Keeps cashier tapping to 1 click for common requests (e.g. Sambal pisah / campur for Katsu Matah & Dadar Taichan).
 */
export function getQuickNoteChips(
  name: string,
  categoryType: "BEVERAGE" | "FOOD",
  description?: string | null
): QuickNoteChip[] {
  if (categoryType === "BEVERAGE") {
    return [
      { label: "Less sugar", group: "sugar" },
      { label: "No sugar", group: "sugar" },
      { label: "Less ice", group: "ice" },
      { label: "No ice", group: "ice" },
      { label: "Extra ice", group: "ice" },
    ];
  }

  const haystack = `${name} ${description ?? ""}`.toLowerCase();

  const hasSambal =
    haystack.includes("matah") ||
    haystack.includes("taichan") ||
    haystack.includes("taican") ||
    haystack.includes("sambal") ||
    haystack.includes("sambel");

  if (hasSambal) {
    const chips: QuickNoteChip[] = [
      { label: "Sambal pisah", group: "sambal" },
      { label: "Sambal campur", group: "sambal" },
      { label: "Tanpa sambal", group: "sambal" },
      { label: "Extra pedas" },
    ];
    if (haystack.includes("kerupuk")) {
      chips.push({ label: "Tanpa kerupuk" });
    }
    return chips;
  }

  if (haystack.includes("indomie") || haystack.includes("nyemek")) {
    return [
      { label: "Pedas", group: "spice" },
      { label: "Sedang", group: "spice" },
      { label: "Tidak pedas", group: "spice" },
      { label: "Telor matang", group: "egg" },
      { label: "Telor 1/2 matang", group: "egg" },
    ];
  }

  if (
    haystack.includes("mentai") ||
    haystack.includes("dimsum") ||
    haystack.includes("nugget") ||
    haystack.includes("platter") ||
    haystack.includes("sempol") ||
    haystack.includes("kentang") ||
    haystack.includes("cireng")
  ) {
    return [
      { label: "Saus pisah", group: "sauce" },
      { label: "Tanpa saus", group: "sauce" },
      { label: "Pedas", group: "spice" },
      { label: "Tidak pedas", group: "spice" },
    ];
  }

  if (haystack.includes("pancong") || haystack.includes("balok") || haystack.includes("ketan")) {
    return [
      { label: "Setengah matang", group: "cook" },
      { label: "Matang", group: "cook" },
      { label: "Topping pisah" },
    ];
  }

  return [
    { label: "Sambal pisah", group: "sambal" },
    { label: "Pedas", group: "spice" },
    { label: "Tidak pedas", group: "spice" },
    { label: "Bungkus pisah" },
  ];
}

function splitNoteTokens(notes: string): string[] {
  return notes
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
}

export function hasNoteChip(notes: string, label: string): boolean {
  const target = label.toLowerCase();
  return splitNoteTokens(notes).some((t) => t.toLowerCase() === target);
}

/**
 * Toggles a quick-note chip inside a comma-separated notes string.
 * If the chip belongs to an exclusive group, any other chip from that group is replaced cleanly.
 */
export function toggleNoteChip(
  currentNotes: string,
  chip: QuickNoteChip,
  allChips: QuickNoteChip[]
): string {
  const tokens = splitNoteTokens(currentNotes);
  const targetLower = chip.label.toLowerCase();
  const alreadyPresent = tokens.some((t) => t.toLowerCase() === targetLower);

  if (alreadyPresent) {
    return tokens.filter((t) => t.toLowerCase() !== targetLower).join(", ");
  }

  let next = tokens;
  if (chip.group) {
    const groupLabels = new Set(
      allChips
        .filter((c) => c.group === chip.group)
        .map((c) => c.label.toLowerCase())
    );
    next = tokens.filter((t) => !groupLabels.has(t.toLowerCase()));
  }

  return [...next, chip.label].join(", ");
}
