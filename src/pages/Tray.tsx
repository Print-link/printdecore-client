import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Plus, Printer, ShoppingCart, Storefront, Trash } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { ActionBar, BarTotal, Button, EmptyState } from "../components/ui";
import { toast } from "react-toastify";
import { PageHeader } from "../components/common/PageHeader";
import { DeliveryChoice } from "../components/order/DeliveryChoice";
import { useCart } from "../contexts/CartContext";
import { useAuth } from "../hooks/useAuth";
import { useGeolocation } from "../hooks/useGeolocation";
import { createMarketplaceOrder } from "../services/marketplaceApi";
import { createProvisionalOrder, deliveryReady, type PricedItemPayload } from "../services/orderApi";
import type { CartItem } from "../contexts/CartContext";
import { DiscountCode } from "../components/order/DiscountCode";
import { checkDiscount } from "../services/discountApi";
import { PayLater } from "../components/order/PayLater";
import { money } from "../services/pricingApi";

const itemPayload = (item: CartItem): PricedItemPayload => ({
	measurementUnit: item.measurementUnit,
	quantity: item.quantity,
	choices: item.choices,
	size: item.size,
	pages: item.pages,
	...(item.fields && { fields: item.fields }),
	options: item.pages !== undefined || item.files.length ? { filePages: item.pages, files: item.files.length ? item.files : undefined } : undefined,
});

/** A file attached to the item, or given in one of the service's own file fields */
const hasFile = (item: CartItem) =>
	item.files.length > 0 ||
	Object.values(item.fields ?? {}).some((v) => Array.isArray(v) && v.some((f) => !!f && typeof f === "object" && "url" in f));

/**
 * The tray: what's been set up, delivery, and placing the order. A
 * shop accepts first — the chosen one, or the first of those nearby — and then
 * it's paid for from the order page. Prices are always the server's.
 */
export const Tray = () => {
	const navigate = useNavigate();
	const { user } = useAuth();
	const { userLocation } = useGeolocation();
	const { cart, vendor, comment, setComment, delivery, setDelivery, removeFromCart, clearCart, getCartTotal } = useCart();
	const [submitting, setSubmitting] = useState(false);

	// Fill in the phone from the account when it's still blank
	useEffect(() => {
		if (user?.phoneNumber && !delivery?.recipientPhone) setDelivery({ fulfilment: "delivery", ...delivery, recipientPhone: user.phoneNumber });
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [user?.phoneNumber]);

	// A code is for one shop, so it's asked for here only when they've chosen one
	const total = getCartTotal();
	const [code, setCode] = useState("");
	const check = useQuery({
		queryKey: ["discount-check", code, vendor?.id, total],
		queryFn: () => checkDiscount({ code, branchId: vendor!.id, total }),
		enabled: !!code && !!vendor && !!user && total > 0,
		retry: false,
		staleTime: 60_000,
	});
	const discount = code && check.data ? { code: check.data.code, amount: check.data.discountAmount } : undefined;

	// Saved in the cart before files were required
	const withoutFile = cart.find((item) => !hasFile(item));
	const ready = cart.length > 0 && !withoutFile && deliveryReady(delivery);

	const placeOrder = async () => {
		if (!user) {
			navigate(`/login?returnUrl=${encodeURIComponent("/home/tray")}`);
			return;
		}
		if (!ready || !delivery) return;
		setSubmitting(true);
		try {
			if (vendor) {
				const order = await createMarketplaceOrder({
					branchId: vendor.id,
					comment: comment || undefined,
					discountCode: discount?.code,
					delivery,
					items: cart.map((item) => ({ agentServiceId: item.agentServiceId!, ...itemPayload(item) })),
				});
				clearCart();
				toast.success(`Order sent to ${vendor.name}`);
				navigate(`/home/order/${order.id}`);
				return;
			}
			const order = await createProvisionalOrder({
				clientId: user._id,
				comment: comment || undefined,
				delivery,
				coords: userLocation ?? undefined,
				items: cart.map((item) => ({ serviceTemplateId: item.serviceTemplateId, ...itemPayload(item) })),
			});
			clearCart();
			toast.success("Order sent. We're finding a print shop.");
			navigate(`/home/order/${order.id}`);
		} catch (err) {
			toast.error(err instanceof Error ? err.message : "We couldn't place your order. Please try again.");
			if (discount) check.refetch();
		} finally {
			setSubmitting(false);
		}
	};

	if (cart.length === 0) {
		return (
			<EmptyState
				icon={<ShoppingCart size={26} />}
				title="Your cart is empty"
				body="Browse products and add them to your cart."
				action={<Button onClick={() => navigate("/home")}>Start shopping</Button>}
			/>
		);
	}

	return (
		<div className="w-full max-w-2xl mx-auto">
			<PageHeader title="Your cart" />

			{/* Who's printing it */}
			<div className="flex items-center gap-3 pb-3 border-b border-line">
				<span className="w-10 h-10 shrink-0 rounded-lg bg-fill text-ink flex items-center justify-center">
					{vendor ? <Storefront size={20} /> : <Printer size={20} />}
				</span>
				<span className="flex-1 min-w-0">
					<span className="block text-base font-semibold text-ink truncate">{vendor ? vendor.name : "Printdecore"}</span>
					<span className="block text-sm text-ink-2 truncate">{vendor ? "Payment is due after they accept" : "We'll find a print shop near you"}</span>
				</span>
				<Link to={vendor ? `/home/shops/${vendor.id}` : "/home"} className="tap shrink-0 inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-fill text-sm font-semibold text-ink">
					<Plus size={14} weight="bold" /> Add
				</Link>
			</div>

			<ul className="mb-8">
				{cart.map((item) => (
					<li key={item.id} className="flex gap-3 py-3.5 border-b border-line">
						<div className="flex-1 min-w-0">
							<p className="text-base font-semibold text-ink">{item.serviceName}</p>
							<p className="text-sm text-ink-2 mt-0.5">{item.summaryLines.join(" · ")}</p>
							{item.files.length > 0 && (
								<p className="num text-xs text-ink-3 mt-1">
									{item.files.length} file{item.files.length === 1 ? "" : "s"} attached
								</p>
							)}
						</div>
						<div className="flex flex-col items-end justify-between">
							<p className="num text-base font-semibold text-ink">{money(item.calculatedPrice)}</p>
							<button
								type="button"
								onClick={() => removeFromCart(item.id)}
								className="tap -mr-1.5 p-1.5 rounded-lg text-ink-3 hover:text-bad"
								aria-label={`Remove ${item.serviceName}`}
							>
								<Trash size={16} />
							</button>
						</div>
					</li>
				))}
			</ul>

			<h2 className="mb-3 text-lg font-bold title-tight text-ink">Delivery or pickup</h2>
			<DeliveryChoice delivery={delivery} onChange={setDelivery} />

			<label className="block mt-6">
				<span className="block mb-1.5 text-sm text-ink-2">Instructions for the print shop <span className="text-ink-3">· optional</span></span>
				<textarea
					rows={2}
					value={comment}
					onChange={(e) => setComment(e.target.value)}
					className="w-full px-3 py-3 text-base bg-fill border border-transparent rounded-xl text-ink placeholder:text-ink-3 focus:outline-none focus:border-ink resize-none"
				/>
			</label>

			{vendor && user && (
				<DiscountCode
					className="mt-6"
					discount={discount}
					error={code && check.error ? check.error.message : undefined}
					checking={check.isFetching}
					onApply={async (value) => (value === code ? void check.refetch() : setCode(value))}
					onRemove={async () => setCode("")}
				/>
			)}

			<PayLater
				className="mt-6"
				text={
					vendor
						? `${vendor.name} has 5 minutes to accept your order. Once they do, you'll be asked to pay. If they don't, you can choose another shop.`
						: "We'll send your order to nearby print shops. Once one accepts, you'll be asked to pay."
				}
			/>
			{withoutFile && (
				<p className="mt-2 text-sm text-bad">{withoutFile.serviceName} has no file. Remove it and add it again with your file.</p>
			)}
			{!deliveryReady(delivery) && (
				<p className="mt-2 text-sm text-ink-3">Add your phone number{delivery?.fulfilment !== "pickup" && " and a delivery address"} to continue.</p>
			)}

			<ActionBar>
				<BarTotal label={discount ? `Total, ${money(discount.amount)} off` : "Total"} value={money(total - (discount?.amount ?? 0))} />
				<Button onClick={placeOrder} disabled={!ready || check.isFetching} loading={submitting}>
					{user ? "Place order" : "Sign in to order"}
				</Button>
			</ActionBar>
		</div>
	);
};
