import type { FileInfo } from "../../services/orderApi";
import { fromMm, type LengthUnit, type ProductDefinition } from "../../services/pricingApi";

/** Working out the to-scale picture of a print: what stands beside it, and where everything goes */

export interface SizeMm {
	widthMm: number;
	heightMm: number;
}

/** From here up a customer can't picture the size from the numbers alone */
const LARGE_MM = 500;

/** Priced by area, or big: worth showing at its real size */
export const isLargeFormat = (product: ProductDefinition, size?: SizeMm) =>
	product.pricingUnit === "sqft" || product.pricingUnit === "sqm" || (!!size && Math.max(size.widthMm, size.heightMm) >= LARGE_MM);

/* ─── What the print is shown beside ─── */

export type Reference = "a4" | "person" | "car";
export const PERSON = { w: 520, h: 1700 };
export const CAR = { w: 4300, h: 1450 };
export const A4 = { w: 210, h: 297 };
const GAP = 350;
/** How high the bottom of a print hangs above the ground */
const HANG = 800;

export const referenceFor = (size: SizeMm, outdoors: boolean): Reference => {
	if (Math.max(size.widthMm, size.heightMm) < LARGE_MM) return "a4";
	return outdoors && size.widthMm >= 9000 ? "car" : "person";
};

export interface SceneLayout {
	/** Pixels per millimetre */
	scale: number;
	groundY: number;
	/** Left edge of the car, when there is one */
	carX: number;
	/** Left edge of the person or the A4 sheet */
	refX: number;
	print: { x: number; y: number; w: number; h: number };
}

const PAD = { left: 20, right: 84, top: 48, bottom: 44 };

/**
 * Everything at one scale, centred. `held` keeps the view still while the corner
 * is dragged: it only zooms out, once the print would leave the picture.
 */
export function layoutScene(stage: { w: number; h: number }, size: SizeMm, ref: Reference, held?: { scale: number; left: number }): SceneLayout {
	const person = ref === "a4" ? A4 : PERSON;
	const gap = ref === "a4" ? 60 : GAP;
	const hang = ref === "a4" ? 0 : HANG;
	const car = ref === "car" ? CAR.w + GAP : 0;
	const beside = car + person.w + gap;
	const roomW = Math.max(40, stage.w - PAD.left - PAD.right);
	const roomH = Math.max(40, stage.h - PAD.top - PAD.bottom);
	const scale = Math.min(roomW / (beside + size.widthMm), roomH / Math.max(hang + size.heightMm, person.h), held?.scale ?? Infinity);
	const spare = roomW - (beside + size.widthMm) * scale;
	const left = held ? Math.min(held.left, PAD.left + spare) : PAD.left + spare / 2;
	const groundY = stage.h - PAD.bottom;
	const h = size.heightMm * scale;
	return {
		scale,
		groundY,
		carX: left,
		refX: left + car * scale,
		print: { x: left + beside * scale, y: groundY - hang * scale - h, w: size.widthMm * scale, h },
	};
}

/* ─── Dragging the corner ─── */

/** The steps a dragged size moves in, so it lands on a size people order */
const STEP: Record<LengthUnit, number> = { mm: 10, cm: 5, m: 0.05, in: 1, ft: 0.5 };

export const snapLength = (mm: number, unit: LengthUnit, min?: number, max?: number) => {
	const step = STEP[unit];
	const clamped = Math.min(max ?? Infinity, Math.max(min ?? 0, mm));
	const inside = (v: number) => fromMm(clamped, unit) === v || (v >= fromMm(min ?? 0, unit) && v <= fromMm(max ?? Infinity, unit));
	const near = Math.max(step, Math.round(fromMm(clamped, unit) / step) * step);
	return Number((inside(near) ? near : fromMm(clamped, unit)).toFixed(3));
};

/* ─── Words ─── */

const MM2_PER_SQFT = 304.8 * 304.8;
export const areaText = ({ widthMm, heightMm }: SizeMm, unit: LengthUnit, pricingUnit: ProductDefinition["pricingUnit"]) => {
	const feet = pricingUnit === "sqft" || (pricingUnit !== "sqm" && (unit === "ft" || unit === "in"));
	const area = (widthMm * heightMm) / (feet ? MM2_PER_SQFT : 1e6);
	return `${area.toLocaleString(undefined, { maximumFractionDigits: area < 10 ? 2 : 1 })} ${feet ? "sq ft" : "m²"}`;
};

/* ─── The customer's design ─── */

const BROWSER_IMAGES = ["jpg", "jpeg", "png", "webp", "gif", "svg", "avif"];
const PHOTOS = ["jpg", "jpeg", "png", "webp", "gif", "avif", "tif", "tiff", "heic"];
const extOf = (f: FileInfo) => (f.format || f.name.split(".").pop() || "").toLowerCase();

/** A picture of an uploaded file: the image store draws one of any page of a PDF, TIFF or AI file */
export function artworkUrl(f: FileInfo, page = 1): string | null {
	if (/^https:\/\/res\.cloudinary\.com\/.+\/image\/upload\//.test(f.url) && extOf(f) !== "svg")
		return f.url.replace("/image/upload/", `/image/upload/c_limit,w_1400,pg_${page}/`).replace(/\.(pdf|tiff?|ai|psd|eps|heic)$/i, ".jpg");
	if (page > 1) return null;
	return BROWSER_IMAGES.includes(extOf(f)) ? f.url : null;
}

/**
 * From how far a photo looks sharp at this size, in metres. The eye tells
 * apart about 1/60 of a degree, which is 87 DPI at one metre. Null for files
 * that scale (PDF, SVG, AI) or when the pixels aren't known.
 */
export function sharpFromMetres(f: FileInfo, size: SizeMm, fit: { w: number; h: number } | null): number | null {
	if (!f.width || !f.height || !PHOTOS.includes(extOf(f))) return null;
	const ratio = fit ? fit.w / fit.h : f.width / f.height;
	const shownMm = Math.min(size.widthMm, size.heightMm * ratio);
	return 87 / (f.width / (shownMm / 25.4));
}
