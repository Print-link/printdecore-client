import { useState, type CSSProperties, type ReactNode } from "react";
import { Check, FileText, Storefront, Timer } from "@phosphor-icons/react";
import { useTheme } from "../../contexts/ThemeContext";

/**
 * waiting: one shop is being asked · searching: several are · accepted: a shop
 * has it · paused: waiting on the customer, so nothing moves
 */
export type CityMood = "waiting" | "searching" | "accepted" | "paused";

/** Places in the picture, in % of its width and height. Roof is where a pin stands, door is the ground in front. */
const ORDER = { x: 50, y: 64 };
const SHOPS = [
	{ roof: { x: 50.4, y: 24 }, door: { x: 50.4, y: 47.9 } },
	{ roof: { x: 18, y: 49 }, door: { x: 18, y: 73.7 } },
	{ roof: { x: 79.5, y: 53.5 }, door: { x: 79.9, y: 72 } },
	{ roof: { x: 88, y: 22 }, door: { x: 90.4, y: 53 } },
];
const at = (p: { x: number; y: number }, extra?: CSSProperties): CSSProperties => ({ left: `${p.x}%`, top: `${p.y}%`, ...extra });

/** From the order up and over to a shop's roof, on a 150 × 100 canvas */
const arc = (to: { x: number; y: number }) => {
	const [x1, y1, x2, y2] = [ORDER.x * 1.5, ORDER.y - 3, to.x * 1.5, to.y - 4];
	return `M${x1} ${y1} Q${(x1 + x2) / 2} ${Math.min(y1, y2) - 16} ${x2} ${y2}`;
};

const Pin = ({ spot, delay, tone = "brand", children }: { spot: { x: number; y: number }; delay: number; tone?: "brand" | "ok" | "quiet"; children: ReactNode }) => (
	<span className="city-pin absolute" style={at(spot, { animationDelay: `${delay}s` })}>
		<span
			className={`relative flex h-9 w-9 items-center justify-center rounded-full border-2 border-surface sm:h-10 sm:w-10 ${
				tone === "ok" ? "bg-ok text-white" : tone === "quiet" ? "bg-fill text-ink-2" : "bg-brand text-black"
			}`}
		>
			{children}
		</span>
		<span className={`mx-auto -mt-0.5 block h-2.5 w-0.5 rounded-full ${tone === "ok" ? "bg-ok" : tone === "quiet" ? "bg-ink-3" : "bg-ink"}`} />
	</span>
);

/**
 * The customer's order going out to print shops around the city. Decorative:
 * the words beside it say the same thing, so screen readers skip it. The
 * pictures are in public/scenes; everything that moves is drawn over them.
 */
export const CityScene = ({ mood, shops = 1 }: { mood: CityMood; shops?: number }) => {
	const { theme } = useTheme();
	const [ready, setReady] = useState(false);
	const layer = (name: string) => `/scenes/city-${theme === "dark" ? "night" : "day"}-${name}.webp`;
	const live = mood === "waiting" || mood === "searching";
	const asked = SHOPS.slice(0, mood === "searching" ? Math.min(SHOPS.length, Math.max(1, shops)) : 1);
	const full = "absolute inset-0 h-full w-full";

	return (
		<div className="city relative aspect-[3/2] w-full select-none overflow-hidden md:aspect-auto md:h-full md:min-h-[360px]" aria-hidden>
			<div className={`city-stage absolute transition-opacity duration-500 ${ready ? "opacity-100" : "opacity-0"} ${mood === "paused" ? "city-paused" : ""}`}>
				<img src={layer("ground")} alt="" draggable={false} className={full} />
				{live && (
					<>
						<span className="city-ripple absolute" style={at(ORDER)} />
						<span className="city-ripple absolute" style={at(ORDER, { animationDelay: "1.4s" })} />
						{asked.map((s, i) => (
							<span key={i} className="city-ripple city-ripple-sm absolute" style={at(s.door, { animationDelay: `${0.9 + i * 0.7}s` })} />
						))}
					</>
				)}
				<img src={layer("back")} alt="" draggable={false} className={full} onLoad={() => setReady(true)} />
				{mood === "accepted" && (
					<div className="city-van absolute inset-0">
						<img src={layer("van")} alt="" draggable={false} className="absolute h-[16%] w-[13.333%] -translate-x-1/2 -translate-y-1/2" style={{ left: "38.64%", top: "55.28%" }} />
					</div>
				)}
				<img src={layer("front")} alt="" draggable={false} className={full} />

				{live && (
					<svg viewBox="0 0 150 100" className={full} fill="none" strokeLinecap="round">
						{asked.map((s, i) => (
							<g key={i}>
								<path d={arc(s.roof)} className="stroke-ink/20" strokeWidth="0.5" strokeDasharray="0.1 1.7" />
								<path d={arc(s.roof)} pathLength={100} className="city-signal stroke-brand" strokeWidth="1.1" style={{ animationDelay: `${i * 0.7}s` }} />
							</g>
						))}
					</svg>
				)}
				{mood !== "accepted" && (
					<span className="absolute flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-surface bg-ink text-page" style={at(ORDER)}>
						<FileText size={16} weight="fill" />
					</span>
				)}
				{asked.map((s, i) => (
					<Pin key={`${mood}-${i}`} spot={s.roof} delay={mood === "accepted" ? 1.9 : 0.25 + i * 0.18} tone={mood === "accepted" ? "ok" : mood === "paused" ? "quiet" : "brand"}>
						{mood === "accepted" ? <Check size={20} weight="bold" /> : mood === "paused" ? <Timer size={20} weight="bold" /> : <Storefront size={20} weight="fill" />}
					</Pin>
				))}
			</div>
		</div>
	);
};
