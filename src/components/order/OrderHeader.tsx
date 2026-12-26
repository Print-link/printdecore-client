import { MapPin, ChatDots, CheckCircle } from "@phosphor-icons/react";
import { Button } from "../ui";
import { orderRef } from "../../utils/orderRef";
import { ORDER_STEPS, orderStatusStyle, statusNote, stepIndex, stepLabel } from "../../utils/orderStatus";
import type { OrderStatus } from "../../services/orderApi";

/** "16 Dec 2026, 1:25 PM": short enough to sit beside the status on a phone */
const placedAt = (at: string) =>
	`${new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}, ${new Date(at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;

interface OrderHeaderProps {
	orderId?: string;
	/** Finding the shop, for its label */
	dispatch?: { state: string; canFindAnother?: boolean };
	status?: string | OrderStatus;
	/** Set when the shop declined the order — shown as "Declined by shop" */
	declineReason?: string;
	/** For step names and the note: collected vs delivered */
	fulfilmentType?: "delivery" | "pickup";
	/** The shop's ready-by time, once they've accepted */
	readyBy?: string;
	/** The shop making it, for an order placed with a shop */
	shopName?: string;
	/** The shop accepted before payment, so paid means they can start */
	shopAccepted?: boolean;
	/** What they pay, after any discount */
	totalPrice?: number;
	discount?: { code: string; amount: number };
	createdAt?: string;
	hasLocation: boolean;
	onGetDirections: () => void;
	onReportIssue: () => void;
	/** The live tracker below already says where it is, with its own progress */
	tracked?: boolean;
}

export const OrderHeader = ({
	orderId,
	dispatch,
	status,
	declineReason,
	fulfilmentType,
	readyBy,
	shopName,
	shopAccepted,
	totalPrice,
	discount,
	createdAt,
	hasLocation,
	onGetDirections,
	onReportIssue,
	tracked,
}: OrderHeaderProps) => {
	const config = orderStatusStyle({ status, declineReason, dispatch });
	const currentStepIndex = stepIndex(status);
	const note = declineReason || tracked ? null : statusNote({ status, fulfilmentType, readyBy, shopName, shopAccepted });

	const current = ORDER_STEPS[currentStepIndex];

	return (
		<div className={tracked ? "mb-4" : "mb-6"}>
			{orderId && <h1 className="num text-xl font-bold title-tight text-ink">{orderRef(orderId)}</h1>}
			<div className="mt-1.5 flex items-center gap-2 text-sm">
				<span className={`shrink-0 inline-flex items-center gap-1.5 h-6 px-2 rounded-md font-semibold whitespace-nowrap ${config.bg} ${config.color}`}>
					<span className={`w-1.5 h-1.5 rounded-full ${config.dot}`} />
					{config.label}
				</span>
				{createdAt && <span className="num text-ink-3 truncate">{placedAt(createdAt)}</span>}
			</div>
			{!!totalPrice && <p className="num mt-2 text-3xl font-bold title-tight text-ink">GHS {totalPrice.toFixed(2)}</p>}
			{!!totalPrice && discount && (
				<p className="num mt-0.5 text-sm text-ink-2">
					GHS {discount.amount.toFixed(2)} off with {discount.code}
				</p>
			)}

			{/* Progress: one bar per step, the current one named */}
			{!tracked && currentStepIndex >= 0 && (
				<div className="mt-5">
					<div className="flex gap-1" aria-hidden>
						{ORDER_STEPS.map((step, i) => (
							<span key={step.key} className={`h-1 flex-1 rounded-full ${i <= currentStepIndex ? config.dot : "bg-fill-press"}`} />
						))}
					</div>
					<div className="mt-2 flex items-center justify-between text-xs">
						<span className="font-semibold text-ink">{current ? stepLabel(current, fulfilmentType) : ""}</span>
						<span className="num text-ink-3">
							Step {currentStepIndex + 1} of {ORDER_STEPS.length}
						</span>
					</div>
					{/* All steps, from tablet up */}
					<ol className="hidden md:flex mt-3 justify-between text-xs">
						{ORDER_STEPS.map((step, i) => (
							<li key={step.key} className={`flex items-center gap-1 ${i <= currentStepIndex ? "text-ink" : "text-ink-3"}`}>
								{i < currentStepIndex ? <CheckCircle size={14} weight="fill" className="text-ok" /> : step.icon(14)}
								{stepLabel(step, fulfilmentType)}
							</li>
						))}
					</ol>
				</div>
			)}

			{/* Where it is now, in words — the same as their notification said */}
			{note && (
				<div role="status" className="mt-5 flex items-start gap-3 rounded-xl bg-fill p-3">
					<span className={`mt-0.5 shrink-0 ${config.color}`}>{config.icon(18)}</span>
					<div className="min-w-0">
						<p className="text-sm font-semibold text-ink">{note.title}</p>
						<p className="text-sm text-ink-2">{note.body}</p>
					</div>
				</div>
			)}

			{!tracked && (
				<div className="mt-4 flex gap-2">
					{hasLocation && (
						<Button variant="secondary" size="md" onClick={onGetDirections} icon={<MapPin size={16} />}>
							Directions
						</Button>
					)}
					<Button variant="secondary" size="md" onClick={onReportIssue} icon={<ChatDots size={16} />}>
						Report an issue
					</Button>
				</div>
			)}
		</div>
	);
};
