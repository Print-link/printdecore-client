import { useEffect, useState, type ReactNode } from "react";
import { ChatCircleText } from "@phosphor-icons/react";
import { Button } from "../ui";
import { AlertsButton } from "../pwa/AlertsButton";
import { WaitCard } from "./WaitCard";

/**
 * How long a reply usually takes, in minutes. Only for orders the server isn't
 * finding a shop for (older ones): the rest show their real deadline, in
 * ShopSearch. "confirm" matches a shop's 5 minutes to accept and "quote" its
 * 30 to send a price; "accept" is an order paid before shops accepted first.
 */
const TYPICAL_MINUTES = { confirm: 5, quote: 30, accept: 15 } as const;

type Kind = keyof typeof TYPICAL_MINUTES;

const ago = (ms: number) => {
	const m = Math.floor(ms / 60000);
	if (m < 1) return "just now";
	if (m < 60) return `${m} min ago`;
	const h = Math.floor(m / 60);
	return h < 24 ? `${h} h ${m % 60} min ago` : `${Math.floor(h / 24)} day${h >= 48 ? "s" : ""} ago`;
};

/**
 * While a customer waits for a price (or for a shop to confirm), this shows
 * the job moving: it's received, someone is on it, the price is next, and they
 * don't need to stay. The steps come from the real status, and the timing copy
 * says so if it's running late.
 */
export const QuoteTracker = ({
	kind,
	createdAt,
	shopName,
	onAddDetails,
}: {
	/** "confirm": priced, the shop is confirming. "quote": waiting for a price. "accept": paid, the shop is accepting. */
	kind: Kind;
	createdAt?: string;
	/** Who is on it; the Printdecore team when not set */
	shopName?: string;
	/** Scroll to the message box: something useful to do meanwhile */
	onAddDetails?: () => void;
}) => {
	const [now, setNow] = useState(() => Date.now());
	useEffect(() => {
		const id = window.setInterval(() => setNow(Date.now()), 5000);
		return () => window.clearInterval(id);
	}, []);

	const sentAt = createdAt ? new Date(createdAt).getTime() : now;
	const elapsed = Math.max(0, now - sentAt);
	const typical = TYPICAL_MINUTES[kind] * 60000;
	const late = elapsed > typical;
	// The current step fills with time, easing out: it never claims to be done
	const fill = Math.min(0.92, 1 - Math.exp((-1.6 * elapsed) / typical));

	const shop = shopName ?? "The shop";
	const title = kind === "confirm" ? `${shop} is confirming your order` : kind === "accept" ? `${shop} is reviewing your order` : "Your quote is being prepared";
	const timing = late
		? "This is taking longer than usual. We'll notify you when there's an update."
		: kind === "quote"
			? `Most quotes are ready within ${TYPICAL_MINUTES.quote} minutes.`
			: `Usually ${kind === "accept" ? "accepted" : "confirmed"} within ${TYPICAL_MINUTES[kind]} minutes.`;

	const STEPS: Record<Kind, readonly string[]> = {
		quote: ["Request received", "Preparing quote", "Review quote", "Production"],
		confirm: ["Order placed", "Shop confirms", "Payment", "Production"],
		accept: ["Payment received", "Shop review", "Ready time confirmed", "Production"],
	};
	return (
		<WaitCard mood="waiting" title={title} body={timing} progress={{ steps: STEPS[kind], current: 1, fill }}>
			<p className="mt-4 text-sm text-ink-2">Sent {ago(elapsed)}. You can close this page. We'll notify you when there's an update.</p>
			<div className="mt-4 flex flex-wrap gap-2">
				<AlertsButton />
				{onAddDetails && (
					<Button variant="secondary" size="sm" onClick={onAddDetails} icon={<ChatCircleText size={15} />}>
						Add details
					</Button>
				)}
			</div>
		</WaitCard>
	);
};

/** The moment the wait ends: shown once, when it happens on screen */
export const ArrivedBanner = ({ title, text, action }: { title: string; text: string; action?: ReactNode }) => (
	<div role="status">
		<WaitCard mood="accepted" title={title} body={text}>
			{action && <div className="mt-4">{action}</div>}
		</WaitCard>
	</div>
);
