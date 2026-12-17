import type { ReactNode } from "react";
import { CityScene, type CityMood } from "./CityScene";

/**
 * Every wait on an order, in one calm layout: the picture, what's happening,
 * the time left, and how far along it is. Anything the customer can do goes
 * underneath.
 */
export const WaitCard = ({
	mood,
	shops,
	title,
	body,
	time,
	timeLabel,
	progress,
	children,
}: {
	mood: CityMood;
	/** How many shops have been asked */
	shops?: number;
	title: string;
	body: string;
	/** A live countdown, when there's a deadline */
	time?: string;
	timeLabel?: string;
	/** The four stages of the order: which one is now, and how far through it (0 to 1) */
	progress?: { steps: readonly string[]; current: number; fill: number };
	children?: ReactNode;
}) => (
	<section className="mb-6 overflow-hidden rounded-xl border border-line bg-surface md:grid md:grid-cols-[minmax(0,1fr)_minmax(320px,400px)]" aria-label="Order progress">
		<CityScene mood={mood} shops={shops} />
		<div className="relative px-4 pb-4 pt-1 md:self-center md:p-6">
			<div aria-live="polite">
				<h2 className="text-2xl font-bold title-tight text-ink break-words">{title}</h2>
				<p className="mt-1 text-base text-ink-2">{body}</p>
			</div>

			{progress && (
				<div className="mt-5">
					{time && (
						<p className="mb-2 flex items-baseline justify-between gap-3" role="timer">
							<span className="text-sm text-ink-2">{timeLabel}</span>
							<span className="num text-xl font-bold title-tight text-ink">{time}</span>
						</p>
					)}
					<div className="flex gap-1.5" aria-hidden>
						{progress.steps.map((s, i) => (
							<span key={s} className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-fill-press">
								{i < progress.current && <span className="absolute inset-0 rounded-full bg-brand" />}
								{i === progress.current && (
									<span className="wait-bar absolute inset-y-0 left-0 overflow-hidden rounded-full bg-brand transition-[width] duration-1000 ease-linear" style={{ width: `${Math.max(8, Math.min(1, progress.fill) * 100)}%` }} />
								)}
							</span>
						))}
					</div>
					<p className="mt-2 flex justify-between gap-3 text-sm">
						<span className="font-semibold text-ink">
							<span className="sr-only">
								Step {progress.current + 1} of {progress.steps.length}:{" "}
							</span>
							{progress.steps[progress.current]}
						</span>
						{progress.steps[progress.current + 1] && <span className="text-right text-ink-3">Next: {progress.steps[progress.current + 1]}</span>}
					</p>
				</div>
			)}
			{children}
		</div>
	</section>
);
