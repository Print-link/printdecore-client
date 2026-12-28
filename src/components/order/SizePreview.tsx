import { useEffect, useMemo, useRef, useState } from "react";
import type { FileInfo } from "../../services/orderApi";
import { fmtLength, fmtSize, fromMm, type LengthUnit, type ProductDefinition } from "../../services/pricingApi";
import { A4, areaText, artworkUrl, CAR, layoutScene, PERSON, referenceFor, sharpFromMetres, snapLength, type Reference, type SizeMm } from "./printScene";

interface SizePreviewProps {
	size?: SizeMm;
	unit: LengthUnit;
	pricingUnit: ProductDefinition["pricingUnit"];
	limits: ProductDefinition["limits"];
	files: FileInfo[];
	/** Set when the customer chooses the size: the corner can be dragged, and the size matched to their design */
	onResize?: (width: number, height: number) => void;
}

/** Shown before a size is typed: a common banner */
const SAMPLE: SizeMm = { widthMm: 1828.8, heightMm: 914.4 };
/** Room for the labels stays the same whatever the size, so the stage only needs its width */
const stageHeight = (w: number) => Math.round(Math.min(400, Math.max(250, w * 0.68)));

/** Moves towards the new size over a moment, so a change of size is seen, not just read */
function useEased(target: SizeMm, instant: boolean): SizeMm {
	const [shown, setShown] = useState(target);
	const from = useRef(target);
	const { widthMm, heightMm } = target;
	useEffect(() => {
		if (instant || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
			from.current = { widthMm, heightMm };
			setShown(from.current);
			return;
		}
		const start = from.current;
		const t0 = performance.now();
		let frame = requestAnimationFrame(function step(now) {
			const t = Math.min(1, Math.max(0, (now - t0) / 320));
			const k = 1 - (1 - t) ** 3;
			from.current = { widthMm: start.widthMm + (widthMm - start.widthMm) * k, heightMm: start.heightMm + (heightMm - start.heightMm) * k };
			setShown(from.current);
			if (t < 1) frame = requestAnimationFrame(step);
		});
		return () => cancelAnimationFrame(frame);
	}, [widthMm, heightMm, instant]);
	return shown;
}

/** The print at its real size beside a person, with the customer's design on it */
export const SizePreview = ({ size, unit, pricingUnit, limits, files, onResize }: SizePreviewProps) => {
	const box = useRef<HTMLDivElement>(null);
	const [stageW, setStageW] = useState(0);
	const [outdoors, setOutdoors] = useState(true);
	/** While dragging, the view as it was when the drag began */
	const [drag, setDrag] = useState<{ ref: Reference; scale: number; left: number } | null>(null);
	/** The dragged size before it's rounded to a neat one */
	const loose = useRef<SizeMm>(SAMPLE);
	const [art, setArt] = useState<{ url: string; w: number; h: number } | null>(null);

	useEffect(() => {
		const el = box.current;
		if (!el) return;
		const watch = new ResizeObserver(([e]) => setStageW(Math.round(e.contentRect.width)));
		watch.observe(el);
		return () => watch.disconnect();
	}, []);

	const design = useMemo(() => {
		for (const f of files) {
			const url = artworkUrl(f);
			if (url) return { file: f, url };
		}
		return null;
	}, [files]);
	const designUrl = design?.url;
	useEffect(() => {
		if (!designUrl) return;
		let gone = false;
		const img = new Image();
		img.onload = () => !gone && setArt({ url: designUrl, w: img.naturalWidth || 1, h: img.naturalHeight || 1 });
		img.src = designUrl;
		return () => {
			gone = true;
		};
	}, [designUrl]);
	const shownArt = art && art.url === designUrl ? art : null;

	const target = size ?? SAMPLE;
	const shown = useEased(target, !!drag);
	const stage = { w: stageW, h: stageHeight(stageW) };
	const reference = drag?.ref ?? referenceFor(target, outdoors);
	const scene = layoutScene(stage, shown, reference, drag ?? undefined);
	const { print, groundY, scale } = scene;
	const closeUp = reference === "a4";

	const moveTo = (e: React.PointerEvent<SVGGElement>) => {
		if (!drag || !onResize || !box.current) return;
		const rect = box.current.getBoundingClientRect();
		// Past the edge the view zooms out a little with each move, instead of jumping
		const grow = (now: number, next: number) => Math.max(20, Math.min(next, now * 1.06 + 5));
		const w = grow(Math.min(loose.current.widthMm, limits.maxWidthMm ?? Infinity), (e.clientX - rect.left - print.x) / scale);
		const h = grow(Math.min(loose.current.heightMm, limits.maxHeightMm ?? Infinity), (print.y + print.h - (e.clientY - rect.top)) / scale);
		loose.current = { widthMm: w, heightMm: h };
		const next = [snapLength(w, unit, limits.minWidthMm, limits.maxWidthMm), snapLength(h, unit, limits.minHeightMm, limits.maxHeightMm)] as const;
		if (next[0] !== fromMm(target.widthMm, unit) || next[1] !== fromMm(target.heightMm, unit)) onResize(...next);
	};
	const startDrag = (e: React.PointerEvent<SVGGElement>) => {
		e.preventDefault();
		e.currentTarget.setPointerCapture(e.pointerId);
		loose.current = target;
		setDrag({ ref: reference, scale, left: scene.carX });
		if (!size && onResize) onResize(snapLength(target.widthMm, unit, limits.minWidthMm, limits.maxWidthMm), snapLength(target.heightMm, unit, limits.minHeightMm, limits.maxHeightMm));
	};

	// How the design sits on the print
	const artRatio = shownArt ? shownArt.w / shownArt.h : 0;
	const spare = size && shownArt ? artRatio / (size.widthMm / size.heightMm) : 1;
	const mismatch = Math.abs(spare - 1) > 0.03;
	const matched = size && shownArt ? size.widthMm / artRatio : 0;
	const canMatch = !!onResize && mismatch && matched >= (limits.minHeightMm ?? 0) && matched <= (limits.maxHeightMm ?? Infinity);
	const sharpFrom = size && design && shownArt ? sharpFromMetres(design.file, size, shownArt) : null;

	// Bigger prints are looked at from further away
	const viewedFrom = Math.max(5, (Math.hypot(target.widthMm, target.heightMm) / 1000) * 1.5);

	const label = size
		? `Your print at ${fmtSize(size.widthMm, size.heightMm, unit)}, shown to scale beside ${closeUp ? "an A4 sheet" : "a person 1.7 m tall"}`
		: "A sample print beside a person. Enter a width and height to see yours.";

	return (
		<div>
			<div ref={box} className="overflow-hidden rounded-xl ring-1 ring-inset ring-line">
				{stageW > 0 && (
					<svg width={stage.w} height={stage.h} role="img" aria-label={label} className="block select-none">
						<Backdrop w={stage.w} h={stage.h} groundY={groundY} outdoors={outdoors} closeUp={closeUp} />
						{outdoors && !closeUp && (
							<g className="fill-gray-500 dark:fill-gray-600">
								{[print.x, print.x + print.w].map((x, i) => {
									const post = Math.max(2, 60 * scale);
									return <rect key={i} x={i ? x - post : x} y={print.y} width={post} height={groundY - print.y} />;
								})}
							</g>
						)}
						{reference === "car" && <Car x={scene.carX} ground={groundY} scale={scale} />}
						{closeUp ? <Sheet x={scene.refX} bottom={groundY} scale={scale} /> : <Person x={scene.refX} ground={groundY} scale={scale} />}

						{/* The print */}
						<rect
							x={print.x}
							y={print.y}
							width={print.w}
							height={print.h}
							fill="#ffffff"
							className="stroke-gray-400 dark:stroke-gray-500"
							strokeDasharray={size ? undefined : "5 4"}
						/>
						{shownArt ? (
							<image href={shownArt.url} x={print.x} y={print.y} width={print.w} height={print.h} preserveAspectRatio="xMidYMid meet" />
						) : (
							print.w > 84 &&
							print.h > 26 && (
								<text x={print.x + print.w / 2} y={print.y + print.h / 2} textAnchor="middle" dominantBaseline="central" fontSize={13} fill="#74746f">
									{size ? "Your design" : "Your print"}
								</text>
							)
						)}

						{size && (
							<g className="stroke-ink" strokeWidth={1}>
								<path d={`M${print.x} ${print.y - 14}H${print.x + print.w}M${print.x} ${print.y - 19}v10M${print.x + print.w} ${print.y - 19}v10`} />
								<path d={`M${print.x + print.w + 16} ${print.y}V${print.y + print.h}M${print.x + print.w + 11} ${print.y}h10M${print.x + print.w + 11} ${print.y + print.h}h10`} />
							</g>
						)}
						{size && (
							<g className="num fill-ink" fontSize={13} fontWeight={600}>
								<text x={print.x + print.w / 2} y={print.y - 24} textAnchor="middle">
									{fmtLength(size.widthMm, unit)} {unit}
								</text>
								<text x={print.x + print.w + 25} y={print.y + print.h / 2} dominantBaseline="central">
									{fmtLength(size.heightMm, unit)} {unit}
								</text>
							</g>
						)}

						{onResize && (
							<g
								data-testid="resize-corner"
								onPointerDown={startDrag}
								onPointerMove={moveTo}
								onPointerUp={() => setDrag(null)}
								onPointerCancel={() => setDrag(null)}
								style={{ touchAction: "none", cursor: "nesw-resize" }}
							>
								<circle cx={print.x + print.w} cy={print.y} r={22} fill="transparent" />
								<circle cx={print.x + print.w} cy={print.y} r={drag ? 10 : 8} fill="#fbbf24" stroke="#121212" strokeWidth={1.5} />
							</g>
						)}
					</svg>
				)}
			</div>

			<div className="mt-2.5 flex items-start justify-between gap-3">
				<p className="text-sm text-ink-2">
					{size ? (
						<>
							<span className="num font-semibold text-ink">{areaText(size, unit, pricingUnit)}</span>
							<span className="block">{closeUp ? "Shown beside an A4 sheet" : "The person is 1.7 m tall"}</span>
						</>
					) : (
						"Type a size or drag the yellow corner"
					)}
				</p>
				{!closeUp && (
					<div className="shrink-0 inline-flex p-0.5 rounded-lg bg-fill" role="group" aria-label="Place">
						{[true, false].map((o) => (
							<button
								type="button"
								key={String(o)}
								onClick={() => setOutdoors(o)}
								aria-pressed={outdoors === o}
								className={`h-8 px-3 text-sm rounded-md ${outdoors === o ? "bg-surface text-ink font-semibold ring-1 ring-line" : "text-ink-2"}`}
							>
								{o ? "Outdoors" : "Indoors"}
							</button>
						))}
					</div>
				)}
			</div>

			{size && shownArt && (mismatch || sharpFrom !== null) && (
				<div className="mt-3 p-3 rounded-xl bg-fill text-sm text-ink space-y-2" aria-live="polite">
					{mismatch && (
						<div className="flex items-center justify-between gap-3">
							<p>Your design is a different shape, so there's blank space {spare > 1 ? "above and below" : "at the sides"}.</p>
							{canMatch && (
								<button
									type="button"
									onClick={() => onResize!(fromMm(size.widthMm, unit), Number(fmtLength(matched, unit)))}
									className="tap shrink-0 h-8 px-3 text-sm font-semibold rounded-lg bg-ink text-page"
								>
									Match my design
								</button>
							)}
						</div>
					)}
					{sharpFrom !== null && (
						<p className={sharpFrom > viewedFrom ? "text-bad" : undefined}>
							{sharpFrom <= 1
								? "Your design will look sharp up close."
								: sharpFrom <= viewedFrom
									? `Your design will look sharp from about ${Math.ceil(sharpFrom)} m away.`
									: `Your design may look blurry closer than ${Math.ceil(sharpFrom)} m. Use a larger image if you can.`}
						</p>
					)}
				</div>
			)}
		</div>
	);
};

/* ─── The scene, drawn flat ─── */

const Backdrop = ({ w, h, groundY, outdoors, closeUp }: { w: number; h: number; groundY: number; outdoors: boolean; closeUp: boolean }) => {
	if (closeUp) return <rect width={w} height={h} className="fill-[#efece6] dark:fill-[#24221f]" />;
	if (!outdoors)
		return (
			<>
				<rect width={w} height={h} className="fill-[#efece6] dark:fill-[#24221f]" />
				<rect y={groundY - 6} width={w} height={6} className="fill-[#fbfaf7] dark:fill-[#34312c]" />
				<rect y={groundY} width={w} height={h - groundY} className="fill-[#d6c3a5] dark:fill-[#3b3226]" />
			</>
		);
	// A quiet skyline: fixed shapes, so it reads as distance and not as something to measure by
	const blocks = [0.02, 0.14, 0.22, 0.38, 0.5, 0.61, 0.76, 0.87];
	const tall = [34, 58, 42, 66, 38, 54, 72, 46];
	return (
		<>
			<rect width={w} height={h} className="fill-[#e3eef5] dark:fill-[#161d24]" />
			<g className="fill-[#d1e0ea] dark:fill-[#1e2831]">
				{blocks.map((x, i) => (
					<rect key={x} x={x * w} y={groundY - tall[i]} width={w * 0.1} height={tall[i]} />
				))}
			</g>
			<rect y={groundY} width={w} height={h - groundY} className="fill-[#c9ccc8] dark:fill-[#2a2c2b]" />
			<rect y={groundY} width={w} height={3} className="fill-[#b5b9b4] dark:fill-[#383b39]" />
		</>
	);
};

const Person = ({ x, ground, scale }: { x: number; ground: number; scale: number }) => (
	<g transform={`translate(${x} ${ground - PERSON.h * scale}) scale(${scale})`}>
		<path d="M150 850h105v790q0 60-60 60h-45zM265 850h105v850h-45q-60 0-60-60z" className="fill-[#2f3a4a] dark:fill-[#55657c]" />
		<path d="M150 300h220q90 0 100 90l45 420q4 42-34 46-36 3-44-38l-47-330v400H130V488L83 818q-8 41-44 38-38-4-34-46l45-420q10-90 100-90z" className="fill-[#fbbf24]" />
		<path d="M220 215h80v95q-40 42-80 0z" fill="#7a4a2b" />
		<ellipse cx={260} cy={125} rx={98} ry={125} fill="#8a5633" />
		<path d="M160 120Q155 0 260 0t100 120q-30-55-100-55t-100 55z" fill="#1c1512" />
	</g>
);

const Car = ({ x, ground, scale }: { x: number; ground: number; scale: number }) => (
	<g transform={`translate(${x} ${ground - CAR.h * scale}) scale(${scale})`}>
		<path d="M150 1180q-110 0-110-130V800q0-110 130-140l680-110L1330 90q70-80 190-80h1130q120 0 200 90l470 450 700 100q240 40 240 260v150q0 120-120 120z" className="fill-[#5d7285] dark:fill-[#7b91a5]" />
		<path d="M1010 540l400-370q40-40 110-40h480v410zM2120 130h500q80 0 130 50l370 360H2120z" className="fill-[#dbe7ef] dark:fill-[#24303a]" />
		{[960, 3330].map((cx) => (
			<g key={cx}>
				<circle cx={cx} cy={1130} r={320} fill="#1d1f21" />
				<circle cx={cx} cy={1130} r={160} fill="#a1a6aa" />
			</g>
		))}
	</g>
);

const Sheet = ({ x, bottom, scale }: { x: number; bottom: number; scale: number }) => (
	<g>
		<rect x={x} y={bottom - A4.h * scale} width={A4.w * scale} height={A4.h * scale} fill="#ffffff" className="stroke-gray-400" />
		<text x={x + (A4.w * scale) / 2} y={bottom - (A4.h * scale) / 2} textAnchor="middle" dominantBaseline="central" fontSize={13} fill="#74746f">
			A4
		</text>
	</g>
);
