import { useEffect, useRef, useState } from "react";
import { CaretLeft, CaretRight } from "@phosphor-icons/react";
import type { FileInfo } from "../../services/orderApi";
import { artworkUrl } from "./printScene";
import { layoutDesk, paperText, placeOf, stackLayers, type PaperJob } from "./paperScene";

interface PaperPreviewProps {
	job: PaperJob;
	document?: FileInfo;
	/** The longest side of the biggest sheet on offer, so sizes can be told apart */
	largestMm: number;
}

const move = "transition-all duration-300 ease-out motion-reduce:transition-none";
const pagerButton = "tap w-9 h-9 flex items-center justify-center rounded-full text-ink hover:bg-fill disabled:opacity-30";

/** The customer's document on a desk, at its real size beside a pen: turn its pages, see its sides, colour and stack */
export const PaperPreview = ({ job, document: file, largestMm }: PaperPreviewProps) => {
	const box = useRef<HTMLDivElement>(null);
	const [stageW, setStageW] = useState(0);
	const [turned, setTurned] = useState<{ page: number; how: "turn" | "next" | "prev" | "" }>({ page: 1, how: "" });
	/** Pages whose picture loaded, and the shape of each */
	const [shapes, setShapes] = useState<Record<string, number>>({});
	const [failed, setFailed] = useState<Record<string, true>>({});

	useEffect(() => {
		const el = box.current;
		if (!el) return;
		const watch = new ResizeObserver(([e]) => setStageW(Math.round(e.contentRect.width)));
		watch.observe(el);
		return () => watch.disconnect();
	}, []);

	// Both sides of the last sheet can be seen, even when nothing is printed on its back
	const faces = job.bothSides ? Math.max(1, job.sheets) * 2 : Math.max(1, job.pages);
	const page = Math.min(turned.page, faces);
	const { sheet, back } = placeOf(page, job.bothSides);
	const blank = page > Math.max(1, job.pages);
	const url = file && !blank ? artworkUrl(file, page) : null;
	const shape = url ? shapes[url] : undefined;
	// The next page is fetched early, so turning to it is instant
	const nextUrl = file && page < job.pages ? artworkUrl(file, page + 1) : null;
	useEffect(() => {
		if (nextUrl) new Image().src = nextUrl;
	}, [nextUrl]);
	// A page wider than it's tall turns the sheet round
	const [short, long] = [job.size.widthMm, job.size.heightMm].sort((a, b) => a - b);
	const [first] = Object.values(shapes);
	const size = (shape ?? first ?? 0) > 1 ? { widthMm: long, heightMm: short } : job.size;

	const stage = { w: stageW, h: Math.round(Math.min(360, Math.max(260, stageW * 0.68))) };
	const { scale, w, h } = layoutDesk(stage, size, largestMm);
	const left = (stage.w - w) / 2;
	const top = (stage.h - h) / 2;
	const under = stackLayers(job.sheets - sheet + 1);
	const piles = Math.min(2, job.copies - 1);
	const text = paperText(job);

	const go = (to: number) =>
		setTurned({ page: to, how: job.bothSides && placeOf(to, true).sheet === sheet ? "turn" : to > page ? "next" : "prev" });

	return (
		<div>
			<div
				ref={box}
				role="img"
				aria-label={`${text.title}. ${text.detail}. ${job.blackAndWhite ? "Black and white" : "Colour"}. Shown on a desk beside a pen.`}
				className="relative overflow-hidden rounded-xl bg-[#e4d3b8] dark:bg-[#2c241b] ring-1 ring-inset ring-line"
				style={{ height: stageW ? stage.h : 260 }}
			>
				{stageW > 0 && (
					<>
						<Mug x={left - 62 * scale} y={top + 34 * scale} scale={scale} />
						<Pen x={left + w + 26 * scale} y={top + h - 150 * scale} scale={scale} />

						{/* Other copies, fanned out behind */}
						{Array.from({ length: piles }, (_, i) => piles - i).map((i) => (
							<div key={`copy-${i}`} className={`absolute bg-[#f4f2ec] ring-1 ring-black/15 ${move}`} style={{ left, top, width: w, height: h, transform: `rotate(${i * 5}deg)` }} />
						))}
						{/* The rest of this copy */}
						{Array.from({ length: under }, (_, i) => under - i).map((i) => (
							<div key={`under-${i}`} className={`absolute bg-[#fff] ring-1 ring-black/15 ${move}`} style={{ left: left + i * 1.6, top: top + i * 1.6, width: w, height: h }} />
						))}

						<div className={`absolute ${move}`} style={{ left, top, width: w, height: h }}>
							<div
								key={page}
								onAnimationEnd={() => setTurned((t) => ({ ...t, how: "" }))}
								className={`w-full h-full overflow-hidden bg-[#fff] ring-1 ring-black/15 ${turned.how && `paper-${turned.how}`}`}
							>
								<div className="w-full h-full" style={{ filter: job.blackAndWhite ? "grayscale(1)" : undefined }}>
									{blank ? (
										<span className="w-full h-full flex items-center justify-center text-xs text-gray-400">Blank</span>
									) : (
										<>
											{(!url || failed[url]) && <SamplePage page={page} />}
											{url && !failed[url] && (
												<img
													src={url}
													alt=""
													onLoad={(e) => {
														const { naturalWidth, naturalHeight } = e.currentTarget;
														setShapes((s) => ({ ...s, [url]: naturalWidth / Math.max(1, naturalHeight) }));
													}}
													onError={() => setFailed((f) => ({ ...f, [url]: true }))}
													className={`w-full h-full object-contain ${shape ? "" : "hidden"}`}
												/>
											)}
										</>
									)}
								</div>
							</div>
						</div>

						{job.copies > 1 && (
							<span className="num absolute right-3 top-3 h-7 px-2.5 flex items-center rounded-full bg-ink text-page text-sm font-semibold">× {job.copies.toLocaleString()}</span>
						)}
					</>
				)}
			</div>

			<div className="mt-2.5 flex items-center justify-between gap-3">
				<div className="min-w-0 text-sm" aria-live="polite">
					<p className="num font-semibold text-ink">{text.title}</p>
					<p className="num text-ink-2">{text.detail}</p>
				</div>
				{faces > 1 && (
					<div className="shrink-0 flex items-center gap-1">
						<button type="button" aria-label="Previous side" disabled={page <= 1} onClick={() => go(page - 1)} className={pagerButton}>
							<CaretLeft size={16} weight="bold" />
						</button>
						<div className="num min-w-[92px] text-center text-sm text-ink">
							{blank ? "Blank side" : `Page ${page} of ${Math.max(1, job.pages)}`}
							{job.bothSides && <span className="block text-xs text-ink-2">{back ? "Back" : "Front"}{job.sheets > 1 ? ` of sheet ${sheet}` : ""}</span>}
						</div>
						<button type="button" aria-label="Next side" disabled={page >= faces} onClick={() => go(page + 1)} className={pagerButton}>
							<CaretRight size={16} weight="bold" />
						</button>
					</div>
				)}
			</div>
		</div>
	);
};

/* ─── Things on the desk, drawn flat and to scale ─── */

/** Stands in for a page until there's a document; its colours show what black and white does */
const SamplePage = ({ page }: { page: number }) => (
	<svg viewBox="0 0 210 297" preserveAspectRatio="xMidYMid slice" className="w-full h-full" aria-hidden>
		<rect width="210" height="297" fill="#fff" />
		<rect x="22" y="26" width={page % 2 ? 104 : 78} height="13" rx="2" fill="#a15c07" />
		{[54, 64, 74, 84].map((y, i) => (
			<rect key={y} x="22" y={y} width={i === 3 ? 96 : 166} height="4" rx="2" fill="#d6d6d2" />
		))}
		{page % 2 ? (
			<>
				<rect x="22" y="104" width="166" height="84" rx="3" fill="#fdf3d7" />
				{[34, 58, 44, 70].map((bar, i) => (
					<rect key={bar} x={42 + i * 34} y={180 - bar} width="22" height={bar} fill={["#fbbf24", "#0e7a45", "#fbbf24", "#d92d20"][i]} />
				))}
			</>
		) : (
			<>
				<rect x="22" y="104" width="78" height="84" rx="3" fill="#cfe3d8" />
				<circle cx="61" cy="146" r="24" fill="#0e7a45" />
				{[108, 120, 132, 144, 156, 168].map((y) => (
					<rect key={y} x="112" y={y} width="76" height="4" rx="2" fill="#d6d6d2" />
				))}
			</>
		)}
		{[206, 216, 226, 236, 246].map((y, i) => (
			<rect key={y} x="22" y={y} width={i === 4 ? 70 : 166} height="4" rx="2" fill="#d6d6d2" />
		))}
		<text x="105" y="278" textAnchor="middle" fontSize="9" fill="#74746f">
			{page}
		</text>
	</svg>
);

/** 145 mm long, like a ballpoint */
const Pen = ({ x, y, scale }: { x: number; y: number; scale: number }) => (
	<svg aria-hidden viewBox="0 0 11 145" className={`absolute ${move}`} style={{ left: x, top: y, width: 11 * scale, height: 145 * scale, transform: "rotate(9deg)" }}>
		<path d="M2 16h7v108l-3.5 17L2 124z" fill="#22426b" />
		<path d="M2 124h7l-3.5 17z" fill="#8f979f" />
		<path d="M4.8 138h1.4l-.7 6z" fill="#121212" />
		<rect x="1.4" y="8" width="8.2" height="42" rx="1.6" fill="#17304f" />
		<rect x="8.4" y="11" width="1.8" height="32" rx=".9" fill="#d9dde2" />
	</svg>
);

/** 85 mm across, seen from above */
const Mug = ({ x, y, scale }: { x: number; y: number; scale: number }) => (
	<svg aria-hidden viewBox="0 0 120 90" className={`absolute ${move}`} style={{ left: x - 77 * scale, top: y - 45 * scale, width: 120 * scale, height: 90 * scale }}>
		<rect x="4" y="37" width="40" height="16" rx="8" className="fill-[#f7f7f6] dark:fill-[#d6d6d2]" />
		<circle cx="77" cy="45" r="42.5" className="fill-[#f7f7f6] dark:fill-[#d6d6d2]" />
		<circle cx="77" cy="45" r="36" fill="#5b3a22" />
		<path d="M53 34a27 27 0 0 1 20-16" fill="none" stroke="#84603f" strokeWidth="4" strokeLinecap="round" />
	</svg>
);
