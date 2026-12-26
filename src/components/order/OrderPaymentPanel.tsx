import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowCounterClockwise, CreditCard, LockSimple, WarningCircle } from "@phosphor-icons/react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { useAuth } from "../../hooks/useAuth";
import { getQuotationsForOrder, respondToQuotation } from "../../services/quotationApi";
import { money } from "../../services/pricingApi";
import { Button } from "../ui";
import { AskActions, CancelOrder, NotCharged } from "../request/ShopSearch";
import type { Dispatch } from "../../services/dispatchApi";
import { applyDiscount, removeDiscount } from "../../services/discountApi";
import { DiscountCode } from "./DiscountCode";
import { payForOrder } from "../../utils/payForOrder";

interface OrderPaymentPanelProps {
	order: {
		id: string;
		status?: string;
		totalPrice?: number;
		/** The total less any discount */
		amountDue?: number;
		discount?: { code: string; amount: number };
		discountNotice?: string;
		channel?: "managed" | "marketplace";
		paymentStatus?: string;
		declineReason?: string;
		refundStatus?: string;
		branch?: { name?: string };
		dispatch?: Dispatch;
	};
}

const card = "rounded-xl p-4 mb-6";

/** "Today, 4:30 PM" or "Thu 17 Dec, 4:30 PM" */
const payBy = (at: string) => {
	const d = new Date(at);
	const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
	return d.toDateString() === new Date().toDateString() ? `Today, ${time}` : `${d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}, ${time}`;
};

const DECLINE_REASONS = ["Price is too high", "I need to change the specification", "Turnaround time is too long", "I chose another provider"];

/** The amount, who it's from and what's included, above the button that pays it */
const Bill = ({ label, amount, rows }: { label: string; amount: number; rows: [string, string | undefined][] }) => (
	<>
		<p className="text-sm text-ink-2">{label}</p>
		<p className="num mt-0.5 text-3xl font-bold title-tight text-ink">{money(amount)}</p>
		<dl className="mt-4 divide-y divide-line border-y border-line text-sm">
			{rows.map(
				([name, value]) =>
					value && (
						<div key={name} className="flex justify-between gap-4 py-2.5">
							<dt className="shrink-0 text-ink-2">{name}</dt>
							<dd className="num text-right font-medium text-ink break-words min-w-0">{value}</dd>
						</div>
					)
			)}
		</dl>
	</>
);

/** The price before the discount, and what came off */
const discountRows = (total: number, discount?: { code: string; amount: number }): [string, string][] =>
	discount
		? [
				["Order total", money(total)],
				["Discount", `-${money(discount.amount)}`],
			]
		: [];

const Secure = () => (
	<p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-ink-2">
		<LockSimple size={13} weight="fill" /> Secure payment by Paystack. Production starts after payment.
	</p>
);

/**
 * What the customer does next with an order: wait while Printdecore confirms
 * it, accept and pay the price it sends, or pay a shop for an order placed
 * with them. Amounts and payees always come from the server.
 */
export const OrderPaymentPanel = ({ order }: OrderPaymentPanelProps) => {
	const { user } = useAuth();
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const [busy, setBusy] = useState(false);
	// Declining a price: the customer can say why, and the shop sees it
	const [declining, setDeclining] = useState(false);
	const [reason, setReason] = useState("");

	const { data: quotations = [] } = useQuery({
		queryKey: ["quotations", order.id],
		queryFn: () => getQuotationsForOrder(order.id),
		// PENDING too: to tell the customer a price they declined is being redone
		enabled: order.status === "QUOTED" || order.status === "PENDING",
	});
	const latest = quotations[0];
	const who = order.dispatch?.shopName ?? (order.channel === "marketplace" && order.branch?.name ? order.branch.name : order.channel === "marketplace" ? "The shop" : "Printdecore");
	// ACCEPTED while still QUOTED: they accepted, then left the payment page without paying
	const pending = quotations.find((q) => q.status === "SENT" || q.status === "ACCEPTED");
	const agreed = pending?.status === "ACCEPTED";

	const pay = async (amount: number) => {
		if (!user?.email) return;
		setBusy(true);
		try {
			await payForOrder({ id: order.id, amount }, user.email);
		} catch (err) {
			toast.error(err instanceof Error ? err.message : "We couldn't start your payment. Please try again.");
			setBusy(false);
			// A discount that ran out changes the total: show the new one
			if (order.discount) queryClient.invalidateQueries({ queryKey: ["order", order.id] });
		}
	};

	// Nothing is paid yet, so they can still change their mind
	const cancel = order.dispatch?.canCancel && (
		<div className="mt-1">
			<CancelOrder orderId={order.id} block />
		</div>
	);

	const refresh = () => queryClient.invalidateQueries({ queryKey: ["order", order.id] });
	const off = order.discount?.amount ?? 0;
	const code = (
		<DiscountCode
			className="mt-4"
			discount={order.discount}
			notice={order.discountNotice}
			disabled={busy}
			onApply={async (value) => {
				await applyDiscount(order.id, value);
				await refresh();
			}}
			onRemove={async () => {
				await removeDiscount(order.id);
				await refresh();
			}}
		/>
	);

	const acceptAndPay = async () => {
		if (!pending?.amount) return;
		setBusy(true);
		try {
			if (!agreed) await respondToQuotation(pending.id, true);
			await pay(pending.amount - off);
		} catch (err) {
			toast.error(err instanceof Error ? err.message : "We couldn't accept this quote. Please try again.");
			setBusy(false);
		}
	};

	const decline = async () => {
		if (!pending) return;
		setBusy(true);
		try {
			await respondToQuotation(pending.id, false, reason);
			setDeclining(false);
			setReason("");
			toast.success(`Quote declined. ${who} has been notified.`);
			queryClient.invalidateQueries({ queryKey: ["order", order.id] });
			queryClient.invalidateQueries({ queryKey: ["quotations", order.id] });
		} catch (err) {
			toast.error(err instanceof Error ? err.message : "We couldn't decline this quote. Please try again.");
		} finally {
			setBusy(false);
		}
	};

	// CONFIRMING_AVAILABILITY: the live tracker on the page already says it is being confirmed

	if (order.status === "QUOTED" && pending?.amount) {
		return (
			<section className={`${card} border border-line-strong bg-surface`} aria-label="Quote">
				<Bill label={agreed ? "Amount due" : "Quote total"} amount={pending.amount - off} rows={[["Print shop", who], ...discountRows(pending.amount, order.discount)]} />
				{declining ? (
					<div className="mt-4">
						<p id={`decline-label-${order.id}`} className="text-base font-semibold text-ink">
							Reason for declining <span className="font-normal text-ink-2">(optional)</span>
						</p>
						<div className="mt-2 flex flex-wrap gap-2">
							{DECLINE_REASONS.map((r) => (
								<button
									key={r}
									type="button"
									aria-pressed={reason === r}
									onClick={() => setReason(reason === r ? "" : r)}
									className={`tap min-h-9 px-3 py-1.5 rounded-lg text-left text-sm font-medium ${reason === r ? "bg-ink text-page" : "bg-fill text-ink"}`}
								>
									{r}
								</button>
							))}
						</div>
						<textarea
							aria-labelledby={`decline-label-${order.id}`}
							value={reason}
							onChange={(e) => setReason(e.target.value.slice(0, 300))}
							rows={2}
							placeholder="Add a comment"
							className="mt-3 w-full rounded-xl border border-transparent bg-fill px-3 py-3 text-base text-ink placeholder:text-ink-3 focus:outline-none focus:border-ink resize-none"
						/>
						<p className="mt-1 text-sm text-ink-2">Your reason will be shared with {who}, who can send a revised quote.</p>
						<div className="mt-4 grid grid-cols-2 gap-2">
							<Button variant="secondary" disabled={busy} onClick={() => setDeclining(false)}>
								Back
							</Button>
							<Button variant="dark" loading={busy} onClick={decline}>
								Decline quote
							</Button>
						</div>
					</div>
				) : (
					<>
						{code}
						<div className="mt-4 space-y-2">
							<Button block loading={busy} onClick={acceptAndPay} icon={<CreditCard size={18} />}>
								{agreed ? `Pay ${money(pending.amount - off)}` : "Accept and pay"}
							</Button>
							{!agreed && (
								<Button block variant="secondary" disabled={busy} onClick={() => setDeclining(true)}>
									Decline quote
								</Button>
							)}
						</div>
						<Secure />
						{cancel}
					</>
				)}
			</section>
		);
	}

	// A quote they declined: waiting for a revised one
	if (order.status === "PENDING" && latest?.status === "REJECTED") {
		return (
			<section className={`${card} border border-line-strong bg-surface`} aria-label="Quote declined">
				<h2 className="flex items-center gap-2 text-lg font-bold title-tight text-ink">
					<ArrowCounterClockwise size={18} className="text-ink-2" /> Quote declined
				</h2>
				<p className="mt-1 text-sm text-ink-2">
					You declined {latest.amount ? `the quote of ${money(latest.amount)}` : "this quote"}. {who} can send a revised quote, and we'll notify you when it arrives.
				</p>
				<NotCharged className="mt-3" />
				{order.dispatch?.canFindAnother && (
					<div className="mt-4 border-t border-line pt-4">
						<p className="mb-3 text-sm text-ink-2">You can also request a quote from another print shop.</p>
						<AskActions orderId={order.id} dispatch={order.dispatch} />
					</div>
				)}
			</section>
		);
	}

	if (order.channel === "marketplace" && order.status === "AWAITING_PAYMENT" && order.totalPrice) {
		const due = order.amountDue ?? order.totalPrice;
		return (
			<section className={`${card} border border-line-strong bg-surface`} aria-label="Payment">
				<Bill
					label="Amount due"
					amount={due}
					rows={[
						["Print shop", who],
						["Pay by", order.dispatch?.respondBy && payBy(order.dispatch.respondBy)],
						...discountRows(order.totalPrice, order.discount),
					]}
				/>
				{code}
				<Button block className="mt-4" loading={busy} onClick={() => pay(due)} icon={<CreditCard size={18} />}>
					Pay {money(due)}
				</Button>
				<Secure />
				{cancel}
			</section>
		);
	}

	if (order.declineReason) {
		const unpaid = !order.refundStatus;
		return (
			<section role="status" className={`${card} bg-bad-tint`}>
				<h2 className="flex items-center gap-2 text-base font-bold text-ink">
					<WarningCircle size={18} className="shrink-0 text-bad" /> {who} declined this order
				</h2>
				<p className="mt-1 text-sm text-ink">Reason: {order.declineReason}</p>
				<p className="mt-2 text-sm text-ink">
					{unpaid
						? "You haven't been charged."
						: order.refundStatus === "processed"
							? "Your payment has been refunded in full."
							: order.refundStatus === "failed"
								? "Your refund is being processed. Our team will confirm it shortly."
								: "Your full refund is being processed."}
				</p>
				<Button size="md" className="mt-3" onClick={() => navigate("/home/shops")}>
					Browse print shops
				</Button>
			</section>
		);
	}

	return null;
};
