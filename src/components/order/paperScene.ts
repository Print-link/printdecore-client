import type { Choices, ProductDefinition, ProductOption } from "../../services/pricingApi";
import type { SizeMm } from "./printScene";

/** What a paper job looks like: which sheet, how many of them, and what's on each side */

export interface PaperJob {
	/** "A4", or empty when the sheet has no such name */
	paper: string;
	size: SizeMm;
	bothSides: boolean;
	blackAndWhite: boolean;
	/** 0 until the customer adds a document or types its pages */
	pages: number;
	copies: number;
	/** Sheets in one copy */
	sheets: number;
}

const A_SIZES: Record<string, [number, number]> = { A0: [841, 1189], A1: [594, 841], A2: [420, 594], A3: [297, 420], A4: [210, 297], A5: [148, 210], A6: [105, 148], A7: [74, 105] };
const BLACK_AND_WHITE = /^(black(\s*(and|&|n|\/|-)?\s*white)?|b\s*(&|\/|and|n)?\s*w|gr[ea]y(scale)?|mono(chrome)?)( only| printing| print)?$/i;
const paperName = (name: string) => name.match(/\bA[0-7]\b/i)?.[0].toUpperCase();

export function paperJob(product: ProductDefinition, choices: Choices, visible: Set<string>, given: { size?: SizeMm; pages: number; copies: number }): PaperJob {
	const chosen: ProductOption[] = product.attributes
		.filter((a) => visible.has(a.key))
		.flatMap((a) => a.options.filter((o) => ([] as string[]).concat(choices[a.key] ?? []).includes(o.key)));
	const paper = chosen.map((o) => paperName(o.name)).find(Boolean) ?? "";
	const [widthMm, heightMm] = A_SIZES[paper || "A4"];
	const bothSides = chosen.some((o) => o.specs?.sides === 2);
	const pages = Math.max(0, Math.floor(given.pages) || 0);
	return {
		paper: paper || (given.size ? "" : "A4"),
		size: given.size ?? { widthMm, heightMm },
		bothSides,
		blackAndWhite: chosen.some((o) => BLACK_AND_WHITE.test(o.name.trim())),
		pages,
		copies: Math.max(1, Math.floor(given.copies) || 1),
		sheets: bothSides ? Math.ceil(pages / 2) : pages,
	};
}

const count = (n: number, word: string) => `${n.toLocaleString()} ${word}${n === 1 ? "" : "s"}`;

/** "15 sheets of A4" and "5 pages, both sides, 5 copies" */
export function paperText(job: PaperJob) {
	const of = job.paper ? ` of ${job.paper}` : "";
	return {
		title: job.pages ? `${count(job.sheets * job.copies, "sheet")}${of}` : job.paper || "Your paper",
		detail: job.pages
			? [count(job.pages, "page"), job.bothSides ? "both sides" : "one side", job.copies > 1 && `${job.copies.toLocaleString()} copies`].filter(Boolean).join(", ")
			: "Add your document to see it here",
	};
}

/** Where page `n` is printed: its sheet, and which side of it */
export const placeOf = (n: number, bothSides: boolean) => ({
	sheet: bothSides ? Math.ceil(n / 2) : n,
	back: bothSides && n % 2 === 0,
});

/** The desk from above, at one scale. Small sheets come closer, but still look smaller than big ones. */
export function layoutDesk(stage: { w: number; h: number }, size: SizeMm, largestMm: number) {
	const long = Math.max(size.widthMm, size.heightMm, largestMm * 0.55);
	const scale = Math.min((stage.h - 56) / Math.max(size.heightMm, long), (stage.w - 32) / (size.widthMm + 150));
	return { scale, w: size.widthMm * scale, h: size.heightMm * scale };
}

/** Sheets drawn under the top one: a hint of the stack's height, not a count */
export const stackLayers = (sheets: number) => (sheets <= 1 ? 0 : Math.min(7, 1 + Math.floor(Math.log2(sheets))));
