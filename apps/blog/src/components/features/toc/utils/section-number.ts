// Keep the author's number (including a leading zero) in the badge once.
// Dates, decimals and version numbers are part of the title.
export function sectionNumber(title: string, fallback: string) {
	const match = /^(\d{1,3})(?:\s+|[、．.)）](?!\d)\s*)(\S.*)$/u.exec(title.trim());
	return match
		? { badge: match[1], text: match[2] }
		: { badge: fallback, text: title };
}
