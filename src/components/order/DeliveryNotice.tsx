import { Storefront } from "@phosphor-icons/react";

interface DeliveryNoticeProps {
	hasLocation: boolean;
}

/** For orders the customer collects */
export const DeliveryNotice = ({ hasLocation }: DeliveryNoticeProps) => (
	<div className="flex items-start gap-3 rounded-xl bg-fill p-4">
		<Storefront size={20} className="mt-0.5 shrink-0 text-ink-2" />
		<div className="min-w-0">
			<h3 className="text-sm font-semibold text-ink">Customer pickup</h3>
			<p className="mt-0.5 text-sm text-ink-2">
				We'll notify you when your order is ready to collect. Please bring your order number.
				{hasLocation && " Select Directions above for the route to the shop."}
			</p>
		</div>
	</div>
);
