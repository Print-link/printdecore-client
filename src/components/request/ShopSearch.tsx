import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChatCircleText, MagnifyingGlass, ShieldCheck } from "@phosphor-icons/react";
import { Button, Sheet } from "../ui";
import { AlertsButton } from "../pwa/AlertsButton";
import { WaitCard } from "./WaitCard";
import { useDispatchActions } from "../../hooks/useDispatchActions";
import type { Dispatch } from "../../services/dispatchApi";

const clock = (ms: number) => {
	const s = Math.max(0, Math.ceil(ms / 1000));
	return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/**
 * Time left on the server's clock, so a phone with the wrong time still
 * counts down right. Asks for news the moment it reaches zero.
 */
const useCountdown = (d: Dispatch, receivedAt: number | undefined, onZero?: () => void) => {
	const [now, setNow] = useState(() => Date.now());
	useEffect(() => {
		const id = window.setInterval(() => setNow(Date.now()), 1000);
		return () => window.clearInterval(id);
	}, []);
	const ahead = receivedAt ? new Date(d.serverTime).getTime() - receivedAt : 0;
	const left = d.respondBy ? new Date(d.respondBy).getTime() - (now + ahead) : undefined;
	const over = left !== undefined && left <= 0;
	const asked = useRef<string | undefined>(undefined);
	useEffect(() => {
		if (!over || asked.current === d.respondBy) return;
		asked.current = d.respondBy;
		onZero?.();
	}, [over, d.respondBy, onZero]);
	const total = d.respondBy ? new Date(d.respondBy).getTime() - new Date(d.since).getTime() : 0;
	return { left, share: left !== undefined && total > 0 ? Math.min(1, Math.max(0, left / total)) : 0 };
};

/** Why the customer is being asked, and what finding another shop means */
const askCopy = (d: Dispatch) => {
	const shop = d.shopName ?? "The shop";
	return {
		title: d.askReason === "declined" ? `${shop} declined your order` : d.askReason === "no_quote" ? `${shop} didn't send a quote in time` : `${shop} didn't respond in time`,
		body: d.needsQuote
			? "Would you like us to find another print shop? The first to accept will prepare your quote."
			: "Would you like us to find another print shop? Your price stays the same, and the first shop to accept receives your order.",
	};
};

/** Shown wherever a customer might wonder whether they've paid */
export const NotCharged = ({ className = "" }: { className?: string }) => (
	<p className={`flex items-center gap-1.5 text-sm font-medium text-ok ${className}`}>
		<ShieldCheck size={16} weight="fill" className="shrink-0" /> You haven't been charged
	</p>
);

/** Find another shop · keep waiting · cancel. Used on the order and in the pop-up. */
export const AskActions = ({ orderId, dispatch: d, onDone }: { orderId: string; dispatch: Dispatch; onDone?: () => void }) => {
	const { busy, run } = useDispatchActions(orderId);
	const act = async (action: Parameters<typeof run>[0]) => {
		if (await run(action)) onDone?.();
	};
	return (
		<div className="space-y-2">
			<Button block loading={busy === "find-another-shop"} disabled={!!busy} onClick={() => act("find-another-shop")} icon={<MagnifyingGlass size={18} weight="bold" />}>
				{d.state === "unfilled" ? "Search again" : "Find another shop"}
			</Button>
			{d.canKeepWaiting && (
				<Button block variant="secondary" loading={busy === "keep-waiting"} disabled={!!busy} onClick={() => act("keep-waiting")}>
					Wait 5 more minutes
				</Button>
			)}
			{d.canCancel && <CancelOrder orderId={orderId} onDone={onDone} block />}
		</div>
	);
};

/** Cancel before paying: confirmed once, since it can't be undone */
export const CancelOrder = ({ orderId, onDone, block }: { orderId: string; onDone?: () => void; block?: boolean }) => {
	const { busy, run } = useDispatchActions(orderId);
	const [open, setOpen] = useState(false);
	const close = () => !busy && setOpen(false);
	return (
		<>
			<Button variant="ghost" size={block ? "md" : "sm"} block={block} className="text-ink-2" onClick={() => setOpen(true)}>
				Cancel order
			</Button>
			{/* On the body: this button is sometimes inside another sheet */}
			{createPortal(
			<Sheet open={open} onClose={close} title="Cancel this order?" label="Cancel this order?">
				<div className="px-5 pb-5">
					<p className="text-base text-ink-2">This can't be undone. To order again, you'll need to place a new order.</p>
					<NotCharged className="mt-3" />
					<div className="mt-5 space-y-2">
						<Button
							block
							variant="danger"
							loading={busy === "cancel"}
							onClick={async () => {
								if (!(await run("cancel"))) return setOpen(false);
								setOpen(false);
								onDone?.();
							}}
						>
							Cancel order
						</Button>
						<Button block variant="secondary" disabled={!!busy} onClick={close}>
							Keep order
						</Button>
					</div>
				</div>
			</Sheet>,
			document.body
			)}
		</>
	);
};

/**
 * Finding a shop, live: the chosen shop's five minutes, the question when they
 * run out, the search across shops, and the shop that took the job. Every
 * state, number and countdown comes from the server.
 */
export const ShopSearch = ({
	orderId,
	dispatch: d,
	lastChecked,
	onRefresh,
	onAddDetails,
}: {
	orderId: string;
	dispatch: Dispatch;
	/** When this was received (ms) */
	lastChecked?: number;
	onRefresh?: () => void;
	onAddDetails?: () => void;
}) => {
	const { left, share } = useCountdown(d, lastChecked, onRefresh);
	const shop = d.shopName ?? "The shop";
	// They said no to the price: the same shop can send another, or they can look elsewhere
	const turnedDown = d.state === "accepted" && d.canFindAnother;

	if (d.state === "asking_customer" || d.state === "unfilled" || turnedDown) {
		const copy =
			d.state === "unfilled"
				? { title: "No print shop available yet", body: "Our team has been notified and is looking for a shop. You can also search again now." }
				: turnedDown
					? { title: "Quote declined", body: `${shop} can send a revised quote, or you can request one from another shop.` }
					: askCopy(d);
		return (
			<WaitCard mood="paused" title={copy.title} body={copy.body}>
				<NotCharged className="mb-4 mt-3" />
				<AskActions orderId={orderId} dispatch={d} />
			</WaitCard>
		);
	}

	const finding = d.state === "broadcasting";
	const accepted = d.state === "accepted";
	const pay = d.needsQuote ? "Review quote" : "Payment";
	return (
		<WaitCard
			mood={accepted ? "accepted" : finding ? "searching" : "waiting"}
			shops={d.openOffers}
			title={accepted ? `${shop} accepted your order` : finding ? "Finding a print shop" : `Waiting for ${shop}`}
			body={
				accepted
					? "Your quote is being prepared. You'll review it before paying."
					: finding
						? `Sent to ${d.openOffers === 1 ? "1 nearby shop" : `${d.openOffers} nearby shops`}. The first to accept will fulfil your order.`
						: "If they don't accept in time, you can choose another shop."
			}
			time={d.respondBy ? (left !== undefined && left > 0 ? clock(left) : "Updating…") : undefined}
			timeLabel={accepted ? "Quote due in" : finding ? "Time remaining" : "Time to accept"}
			progress={{
				steps: accepted ? ["Order accepted", "Preparing quote", "Review quote", "Production"] : ["Order placed", "Shop accepts", pay, "Production"],
				current: 1,
				fill: d.respondBy ? 1 - share : 0,
			}}
		>
			<NotCharged className="mt-5" />
			<p className="mt-1 text-sm text-ink-2">You can close this page. We'll notify you when {accepted ? "your quote is ready" : finding ? "a shop accepts" : "there's an update"}.</p>
			<div className="mt-4 flex flex-wrap items-center gap-2">
				<AlertsButton />
				{onAddDetails && (
					<Button variant="secondary" size="sm" onClick={onAddDetails} icon={<ChatCircleText size={15} />}>
						Add details
					</Button>
				)}
				{d.canCancel && <CancelOrder orderId={orderId} />}
			</div>
		</WaitCard>
	);
};

/** The same question, wherever the customer is in the app */
export const AskSheet = ({ orderId, dispatch: d, open, onClose, onDone }: { orderId: string; dispatch: Dispatch; open: boolean; onClose: () => void; onDone?: () => void }) => {
	const copy = askCopy(d);
	return (
		<Sheet open={open} onClose={onClose} title={copy.title} label="Find another print shop">
			<div className="px-5 pb-5">
				<p className="text-base text-ink-2">{copy.body}</p>
				<NotCharged className="mt-3 mb-5" />
				<AskActions orderId={orderId} dispatch={d} onDone={onDone ?? onClose} />
			</div>
		</Sheet>
	);
};
