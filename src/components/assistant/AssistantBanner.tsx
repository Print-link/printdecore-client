import { useNavigate } from "react-router-dom";
import { ArrowRight } from "@phosphor-icons/react";

/**
 * The Print Assistant banner, the web twin of the iOS app's: a dark navy card
 * with a warm glow, the pitch on the left and a 3D stack of print stock with a
 * cedi coin on the right. The whole card opens the assistant chat. On hover
 * the sheets lift apart a little and the coin rises.
 */
export const AssistantBanner = ({ className = "" }: { className?: string }) => {
	const navigate = useNavigate();

	return (
		<button
			type="button"
			onClick={() => navigate("/home/print-assistant")}
			aria-label="Print Assistant. Chat now to get prices for a custom job."
			className={`assistant-banner tap group relative isolate block w-full overflow-hidden rounded-[20px] text-left shadow-[0_8px_28px_-6px_rgba(0,0,0,0.28)] ring-1 ring-inset ring-white/[0.08] ${className}`}
			style={{
				background: [
					"radial-gradient(150px circle at 88% 55%, rgba(251,191,36,0.35), transparent)",
					"linear-gradient(to bottom left, #212938, #12171f)",
				].join(", "),
			}}
		>
			<span className="relative z-10 flex flex-col items-start gap-1.5 py-[18px] pl-[18px] pr-[128px] sm:py-7 sm:pl-7 sm:pr-[230px]">
				<span className="text-[11px] font-bold uppercase tracking-[0.1em] text-brand">Print Assistant</span>
				<span className="text-xl font-bold leading-tight text-white sm:text-2xl">Can't find what you need?</span>
				<span className="max-w-md text-[13px] leading-snug text-white/70 sm:max-w-xl sm:text-sm">
					Chat with the Print Assistant and compare prices from verified print shops.
				</span>
				<span className="mt-1.5 inline-flex h-[38px] items-center gap-1.5 rounded-full bg-brand px-4 text-sm font-semibold text-black transition-colors group-hover:bg-brand-press">
					Chat Now
					<ArrowRight size={13} weight="bold" />
				</span>
			</span>

			<span aria-hidden className="absolute right-[-8px] top-1/2 h-[150px] w-[150px] -translate-y-1/2 sm:right-6 sm:h-[190px] sm:w-[190px]">
				<StockIllustration />
			</span>
		</button>
	);
};

/* ─── The illustration ─── */

// One slab of stock, drawn isometrically in a 104 × 60 box (the iOS geometry)
const W = 104;
const H = 52;
const T = 8;
const L = [0, H / 2];
const TOP = [W / 2, 0];
const R = [W, H / 2];
const B = [W / 2, H];
const pts = (...p: number[][]) => p.map(([x, y]) => `${x},${y}`).join(" ");

/** A point on the slab's top face: u runs up-right, v down-right */
const onTop = (u: number, v: number) => [L[0] + u * (W / 2) + v * (W / 2), L[1] - u * (H / 2) + v * (H / 2)];

interface SlabProps {
	id: string;
	top: [string, string];
	left: string;
	right: string;
	y: number;
	lines?: boolean;
	className?: string;
}

const Slab = ({ id, top, left, right, y, lines, className = "" }: SlabProps) => (
	// Centred in the 150 × 150 frame, then moved down by y
	<g transform={`translate(${75 - W / 2} ${75 - (H + T) / 2 + y})`}>
		<g className={className}>
			<defs>
				<linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
					<stop offset="0" stopColor={top[0]} />
					<stop offset="1" stopColor={top[1]} />
				</linearGradient>
			</defs>
			<polygon points={pts(L, B, [B[0], B[1] + T], [L[0], L[1] + T])} fill={left} />
			<polygon points={pts(B, R, [R[0], R[1] + T], [B[0], B[1] + T])} fill={right} />
			<polygon points={pts(L, TOP, R, B)} fill={`url(#${id})`} stroke="rgba(255,255,255,0.55)" strokeWidth={0.6} />
			{lines &&
				[
					[0.22, 0.78],
					[0.38, 0.62],
					[0.54, 0.7],
				].map(([v, end]) => {
					const [x1, y1] = onTop(0.18, v);
					const [x2, y2] = onTop(end, v);
					return <line key={v} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#9ea8bd" strokeWidth={2} strokeLinecap="round" />;
				})}
		</g>
	</g>
);

const StockIllustration = () => (
	<svg viewBox="0 0 150 150" className="h-full w-full overflow-visible">
		<defs>
			<filter id="ab-shadow" x="-50%" y="-50%" width="200%" height="200%">
				<feGaussianBlur stdDeviation="9" />
			</filter>
			<filter id="ab-coin-shadow" x="-50%" y="-50%" width="200%" height="200%">
				<feDropShadow dx="0" dy="6" stdDeviation="5" floodColor="#000" floodOpacity="0.4" />
			</filter>
			<linearGradient id="ab-coin" x1="0" y1="0" x2="1" y2="1">
				<stop offset="0" stopColor="#ffd666" />
				<stop offset="1" stopColor="#eb8c14" />
			</linearGradient>
		</defs>

		{/* Shadow on the floor */}
		<ellipse cx="75" cy="129" rx="56" ry="14" fill="rgba(0,0,0,0.45)" filter="url(#ab-shadow)" />

		<Slab id="ab-grey" top={["#6b6b6b", "#4d4d4d"]} left="#333333" right="#242424" y={24} />
		<Slab id="ab-yellow" top={["#ffc740", "#ed940f"]} left="#b8660d" right="#8c4a08" y={8} className="ab-lift-1" />
		<Slab id="ab-paper" top={["#ffffff", "#dbdbdb"]} left="#c7c7c7" right="#9e9e9e" y={-8} lines className="ab-lift-2" />

		{/* The price: a cedi coin */}
		<g className="ab-coin" filter="url(#ab-coin-shadow)">
			<circle cx="113" cy="33" r="23" fill="url(#ab-coin)" />
			<circle cx="113" cy="33" r="22.5" fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth="1" />
			<circle cx="113" cy="33" r="17.5" fill="none" stroke="rgba(115,64,5,0.35)" strokeWidth="1" />
			<text x="113" y="33" textAnchor="middle" dominantBaseline="central" fontSize="24" fontWeight="800" fill="#4d2903" fontFamily="ui-rounded, 'SF Pro Rounded', system-ui, sans-serif">
				₵
			</text>
		</g>
	</svg>
);
