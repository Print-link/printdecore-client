import { useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { PaperPlaneRight, Paperclip, SpinnerGap } from "@phosphor-icons/react";
import { toast } from "react-toastify";
import { PageHeader } from "../components/common/PageHeader";
import { ArrivedBanner, QuoteTracker } from "../components/request/QuoteTracker";
import { ShopSearch } from "../components/request/ShopSearch";
import { isSearching } from "../services/dispatchApi";
import { useArrivalAlert } from "../hooks/useArrivalAlert";
import { useOrder } from "../hooks/useOrders";
import { detailLines, getPrintRequest, getRequestMessages, sendRequestMessage } from "../services/printRequestApi";
import { money } from "../services/pricingApi";

/** Waiting on someone else: a price, or the shop's confirmation */
const WAITING = ["PENDING", "CONFIRMING_AVAILABILITY"];

const STATUS: Record<string, string> = {
	PENDING: "Quote requested",
	CONFIRMING_AVAILABILITY: "Awaiting acceptance",
	AWAITING_PAYMENT: "Payment due",
	QUOTED: "Quote ready",
	PAID: "Paid",
	RECEIVED: "Received by the printer",
	IN_PROGRESS: "Being printed",
	PRINTING: "Being printed",
	QUALITY_CHECK: "Quality check",
	READY_FOR_PICKUP: "Ready for pickup",
	OUT_FOR_DELIVERY: "Out for delivery",
	DELIVERED: "Delivered",
	COMPLETED: "Completed",
	CANCELLED: "Cancelled",
};

/** One Print Assistant request: what was asked, where it stands, and the conversation with the team */
export const PrintRequestDetails = () => {
	const { id } = useParams<{ id: string }>();
	const queryClient = useQueryClient();
	const [message, setMessage] = useState("");
	const [sending, setSending] = useState(false);
	const messageInput = useRef<HTMLInputElement>(null);

	const { data: request, isLoading, isError, dataUpdatedAt, refetch } = useQuery({
		queryKey: ["printRequest", id],
		queryFn: () => getPrintRequest(id!),
		enabled: !!id,
		// While it waits for a price, check often so the news lands the moment it's in
		refetchInterval: (q) => (isSearching(q.state.data?.dispatch) ? 4_000 : WAITING.includes(q.state.data?.orderStatus ?? "") ? 10_000 : false),
		refetchOnWindowFocus: true,
	});
	// The shop on it, for an order placed with a shop
	const { data: order } = useOrder(request?.orderId);
	const branch = order as { channel?: string; branch?: { name?: string } } | null | undefined;
	const dispatch = request?.dispatch;
	const shopName = dispatch ? dispatch.shopName : branch?.channel === "marketplace" ? branch.branch?.name : undefined;

	const waiting = WAITING.includes(request?.orderStatus ?? "");
	const toPay = request?.orderStatus === "AWAITING_PAYMENT";
	const cancelled = request?.orderStatus === "CANCELLED";
	const arrived = useArrivalAlert(
		// A cancellation isn't news to celebrate
		request ? (waiting ? true : cancelled ? undefined : false) : undefined,
		request?.orderStatus === "QUOTED" ? "Your quote is ready to review" : toPay ? `${shopName ?? "A print shop"} accepted your order` : "Your order is confirmed"
	);
	const { data: messages = [] } = useQuery({
		queryKey: ["printRequestMessages", id],
		queryFn: () => getRequestMessages(id!),
		enabled: !!id,
		refetchInterval: 15000,
	});

	const addDetails = () => {
		messageInput.current?.scrollIntoView({ behavior: "smooth", block: "center" });
		messageInput.current?.focus({ preventScroll: true });
	};

	const send = async () => {
		if (!id || !message.trim()) return;
		setSending(true);
		try {
			await sendRequestMessage(id, message.trim());
			setMessage("");
			queryClient.invalidateQueries({ queryKey: ["printRequestMessages", id] });
		} catch (err) {
			toast.error(err instanceof Error ? err.message : "Couldn't send");
		} finally {
			setSending(false);
		}
	};

	if (isLoading) return <SpinnerGap size={20} className="animate-spin text-brand-ink" />;
	if (isError || !request) {
		return (
			<div className="max-w-2xl mx-auto">
				<PageHeader title="Request" />
				<p className="text-sm text-ink-2">This request couldn't be found.</p>
			</div>
		);
	}

	const status = request.orderStatus ? STATUS[request.orderStatus] ?? request.orderStatus : undefined;
	const price = request.orderTotalPrice ?? request.calculatedPrice;

	return (
		<div className="w-full max-w-2xl mx-auto">
			<PageHeader title={request.serviceName ?? "Your request"} subtitle={`Request ${request.requestNumber}`} />

			{waiting && dispatch && request.orderId && (
				<ShopSearch orderId={request.orderId} dispatch={dispatch} lastChecked={dataUpdatedAt} onRefresh={refetch} onAddDetails={addDetails} />
			)}
			{waiting && !dispatch && (
				<QuoteTracker
					kind={request.orderStatus === "CONFIRMING_AVAILABILITY" ? "confirm" : "quote"}
					createdAt={request.createdAt}
					shopName={shopName}
					lastChecked={dataUpdatedAt}
					onAddDetails={addDetails}
				/>
			)}
			{arrived && !waiting && (
				<ArrivedBanner
					title={request.orderStatus === "QUOTED" ? "Your quote is ready" : toPay ? `${shopName ?? "A print shop"} accepted your order` : "Your order is confirmed"}
					text={
						request.orderStatus === "QUOTED"
							? "Review it and complete payment to start production."
							: toPay
								? "Complete payment to start production."
								: `${shopName ?? "The shop"} has confirmed your order.`
					}
					action={
						request.orderId && (
							<Link to={`/home/order/${request.orderId}`} className="tap inline-flex items-center h-10 px-4 rounded-xl bg-brand text-black text-sm font-semibold">
								{request.orderStatus === "QUOTED" ? "Review quote" : toPay ? "Go to payment" : "View order"}
							</Link>
						)
					}
				/>
			)}

			<div className="mb-6 pb-6 border-b border-line">
				{status && !waiting && !arrived && <p className="text-sm font-semibold text-brand-ink">{status}</p>}
				{/* While waiting, the tracker above already says the price is on its way */}
				{(price || !waiting) && <p className="num text-3xl font-bold title-tight text-ink mt-1">{price ? money(price) : "Quote on request"}</p>}
				<dl className="mt-3 first:mt-0 space-y-1 text-sm text-ink">
					{request.quantity !== undefined && (
						<div>
							<dt className="inline text-ink-2">Quantity: </dt>
							<dd className="inline">{request.quantity}</dd>
						</div>
					)}
					{(request.pages ?? request.filePages) !== undefined && (
						<div>
							<dt className="inline text-ink-2">Pages: </dt>
							<dd className="inline">{request.pages ?? request.filePages}</dd>
						</div>
					)}
					<div>
						<dt className="inline text-ink-2">{request.fulfilmentType === "pickup" ? "Pickup" : "Delivery"}: </dt>
						<dd className="inline">{request.fulfilmentType === "pickup" ? "Collect from the shop" : request.deliveryAddress}</dd>
					</div>
				</dl>
				{detailLines(request.additionalDetails).length > 0 && (
					<ul className="mt-3 space-y-1.5 text-sm text-ink list-disc pl-5">
						{detailLines(request.additionalDetails).map((line, i) => (
							<li key={i}>{line}</li>
						))}
					</ul>
				)}
				{request.attachments.length > 0 && (
					<ul className="mt-3 space-y-1">
						{request.attachments.map((f, i) => (
							<li key={f.publicId || i}>
								<a href={f.url} target="_blank" rel="noreferrer" className="flex items-center gap-2 h-10 px-3 rounded-lg bg-fill text-sm text-ink truncate">
									<Paperclip size={14} /> {f.name}
								</a>
							</li>
						))}
					</ul>
				)}
				{request.orderId && !(arrived && !waiting) && (
					<Link
						to={`/home/order/${request.orderId}`}
						className="tap mt-4 inline-flex items-center h-11 px-4 bg-brand hover:bg-brand-press text-black text-sm font-semibold rounded-xl"
					>
						{request.orderStatus === "QUOTED" ? "Review quote" : toPay ? "Go to payment" : "View order"}
					</Link>
				)}
			</div>

			<h2 className="text-lg font-bold title-tight text-ink mb-3">Messages</h2>
			<div className="space-y-2 mb-3">
				{messages.length === 0 && <p className="text-sm text-ink-2">Have a question about this request? Send us a message.</p>}
				{messages.map((m) => {
					const mine = m.senderType === "customer";
					const quote = m.cardType === "quote" && m.cardPayload?.amount !== undefined;
					return (
						<div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
							<div
								className={`max-w-[80%] px-3.5 py-2.5 rounded-2xl text-sm ${
									mine ? "bg-brand text-black rounded-br-md" : "bg-fill text-ink rounded-bl-md"
								}`}
							>
								{quote && <p className="font-bold">Quote: {money(m.cardPayload!.amount!)}</p>}
								{m.body && <p className="whitespace-pre-wrap">{m.body}</p>}
								<p className={`num text-xs mt-1 ${mine ? "opacity-60" : "text-ink-3"}`}>{new Date(m.createdAt).toLocaleString()}</p>
							</div>
						</div>
					);
				})}
			</div>
			<form
				className="flex gap-2"
				onSubmit={(e) => {
					e.preventDefault();
					send();
				}}
			>
				<input
					ref={messageInput}
					value={message}
					onChange={(e) => setMessage(e.target.value)}
					placeholder="Write a message"
					aria-label="Message"
					className="flex-1 h-11 px-3 text-base bg-fill border border-transparent rounded-xl text-ink placeholder:text-ink-3 focus:outline-none focus:border-ink"
				/>
				<button
					type="submit"
					disabled={sending || !message.trim()}
					className="tap w-11 h-11 shrink-0 flex items-center justify-center rounded-xl bg-brand text-black"
					aria-label="Send message"
				>
					{sending ? <SpinnerGap size={16} className="animate-spin" /> : <PaperPlaneRight size={16} />}
				</button>
			</form>
		</div>
	);
};
