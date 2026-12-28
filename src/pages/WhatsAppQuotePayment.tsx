import { useState, useEffect, useCallback, useRef, type ReactNode } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
	Check,
	Clock,
	XCircle,
	WarningCircle,
	LockSimple,
	Phone,
	EnvelopeSimple,
	MapPin,
	ArrowRight,
} from "@phosphor-icons/react";
import { toast } from "react-toastify";
import axios from "axios";
import { useAuth } from "../hooks/useAuth";
import { useReconnect } from "../hooks/useOnline";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

// ─── Types ─────────────────────────────────────────────────────────────

interface QuoteData {
	id: string;
	category: string;
	description?: string;
	amount: number;
	currency: string;
	status: string;
	paymentStatus: string;
	expiresAt?: string;
	branchName?: string;
	branchCoverImage?: string;
	branchAddress?: string;
	branchEmail?: string;
	branchPhone?: string;
	contactName?: string;
	paystackSubaccountId?: string;
	createdAt: string;
}

// ─── Helpers ───────────────────────────────────────────────────────────

const TRANSACTION_FEE_RATE = 0.0195; // 1.95%

const CURRENCY_SYMBOLS: Record<string, string> = {
	GHS: "GH₵",
	NGN: "₦",
	USD: "$",
	GBP: "£",
	EUR: "€",
};

const formatCurrency = (amount: number, currency: string) =>
	`${CURRENCY_SYMBOLS[currency] || `${currency} `}${amount.toLocaleString("en-US", {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2,
	})}`;

const calcTransactionFee = (amount: number) =>
	Math.round(amount * TRANSACTION_FEE_RATE * 100) / 100;

const formatDate = (value: string | Date) =>
	new Date(value).toLocaleDateString("en-GB", {
		day: "numeric",
		month: "short",
		year: "numeric",
	});

const quoteNumber = (id: string) => `Q-${id.replace(/-/g, "").slice(-8).toUpperCase()}`;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const getToken = (): string | null => localStorage.getItem("token");

const authHeaders = () => {
	const token = getToken();
	return token ? { Authorization: `Bearer ${token}` } : {};
};

// ─── Layout pieces ─────────────────────────────────────────────────────

const MerchantMark = ({ name, image }: { name?: string; image?: string }) => {
	const [failed, setFailed] = useState(false);
	const initial = (name || "P").trim().charAt(0).toUpperCase();

	if (image && !failed) {
		return (
			<img
				src={image}
				alt=""
				onError={() => setFailed(true)}
				className="w-8 h-8 rounded-md object-cover border border-line bg-surface flex-shrink-0"
			/>
		);
	}
	return (
		<div className="w-8 h-8 rounded-md bg-ink text-page flex items-center justify-center text-sm font-semibold flex-shrink-0">
			{initial}
		</div>
	);
};

const Shell = ({
	quote,
	children,
}: {
	quote?: QuoteData | null;
	children: ReactNode;
}) => (
	<div className="min-h-screen bg-fill flex flex-col">
		<header className="bg-surface border-b border-line">
			<div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
				<div className="flex items-center gap-3 min-w-0">
					{quote ? (
						<>
							<MerchantMark name={quote.branchName} image={quote.branchCoverImage} />
							<span className="text-[15px] font-semibold text-ink truncate">
								{quote.branchName || "Quote"}
							</span>
						</>
					) : (
						<span className="text-[15px] font-semibold text-ink">Printdecore</span>
					)}
				</div>
				<span className="flex items-center gap-1.5 text-xs text-ink-2 flex-shrink-0">
					<LockSimple size={14} weight="bold" />
					Secure checkout
				</span>
			</div>
		</header>

		<main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
			{children}
		</main>

		<footer className="pb-8 px-4 text-center text-xs text-ink-3">
			Powered by <span className="font-medium text-ink-2">Printdecore</span>
		</footer>
	</div>
);

const Card = ({ className = "", children }: { className?: string; children: ReactNode }) => (
	<section className={`bg-surface border border-line rounded-xl ${className}`}>{children}</section>
);

const Spinner = ({ className = "" }: { className?: string }) => (
	<span
		aria-hidden
		className={`inline-block w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin ${className}`}
	/>
);

const StatusPanel = ({
	icon,
	tone,
	title,
	children,
}: {
	icon: ReactNode;
	tone: "ok" | "bad" | "neutral";
	title: string;
	children: ReactNode;
}) => {
	const toneClass =
		tone === "ok"
			? "bg-ok-tint text-ok"
			: tone === "bad"
			? "bg-bad-tint text-bad"
			: "bg-fill text-ink-2";
	return (
		<div className="max-w-md mx-auto">
			<Card className="px-6 py-8 sm:px-8">
				<div className={`w-12 h-12 rounded-full flex items-center justify-center mb-5 ${toneClass}`}>
					{icon}
				</div>
				<h1 className="text-xl font-semibold text-ink title-tight mb-1.5">{title}</h1>
				{children}
			</Card>
		</div>
	);
};

const DetailRow = ({ label, children }: { label: string; children: ReactNode }) => (
	<div className="flex items-baseline justify-between gap-6 py-2.5">
		<dt className="text-sm text-ink-2 flex-shrink-0">{label}</dt>
		<dd className="text-sm text-ink text-right min-w-0 break-words">{children}</dd>
	</div>
);

const primaryButton =
	"w-full h-12 px-5 rounded-lg bg-brand text-gray-900 text-[15px] font-semibold hover:bg-brand-press active:bg-brand-press transition-colors flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

const secondaryButton =
	"w-full h-11 px-5 rounded-lg border border-line-strong bg-surface text-ink text-sm font-semibold hover:bg-fill transition-colors flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed";

// ─── Component ─────────────────────────────────────────────────────────

export const WhatsAppQuotePayment = () => {
	const { token } = useParams<{ token: string }>();
	const navigate = useNavigate();
	const { user, isLoading: authLoading } = useAuth();

	const [quote, setQuote] = useState<QuoteData | null>(null);
	const [fetching, setFetching] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [paying, setPaying] = useState(false);
	const [verifying, setVerifying] = useState(false);
	const [paymentSuccess, setPaymentSuccess] = useState(false);
	const [declining, setDeclining] = useState(false);
	const [confirmDecline, setConfirmDecline] = useState(false);
	const [claimed, setClaimed] = useState(false);
	const [guestEmail, setGuestEmail] = useState("");
	const [emailTouched, setEmailTouched] = useState(false);
	const [paidReference, setPaidReference] = useState<string | null>(null);

	const paymentWindowRef = useRef<Window | null>(null);
	const messageHandlerRef = useRef<((e: MessageEvent) => void) | null>(null);
	const windowCheckRef = useRef<ReturnType<typeof setInterval> | null>(null);
	const paymentRefRef = useRef<string | null>(null);
	const hasVerifiedRef = useRef(false);
	const payCardRef = useRef<HTMLDivElement | null>(null);
	const [payCardVisible, setPayCardVisible] = useState(true);

	// ─── Page title ─────────────────────────────────────────────────────

	useEffect(() => {
		if (quote?.branchName) document.title = `Pay ${quote.branchName}`;
	}, [quote?.branchName]);

	// ─── Mobile pay bar: shown only while the payment card is off-screen ─

	useEffect(() => {
		const el = payCardRef.current;
		if (!el || typeof IntersectionObserver === "undefined") return;
		const observer = new IntersectionObserver(
			([entry]) => setPayCardVisible(entry.isIntersecting),
			{ threshold: 0.25 }
		);
		observer.observe(el);
		return () => observer.disconnect();
	});

	// ─── Fetch quote details (public) ───────────────────────────────────

	const fetchQuote = useCallback(async () => {
		if (!token) {
			setError("This payment link is invalid.");
			setFetching(false);
			return;
		}

		try {
			setFetching(true);
			const response = await axios.get(`${BASE_URL}/whatsapp-quotes/pay/${token}`);

			if (response.data.success && response.data.data) {
				setQuote(response.data.data);
				if (response.data.data.paymentStatus === "paid") {
					setPaymentSuccess(true);
				}
			} else {
				setError("We couldn't find this quote. Please contact the business that sent it.");
			}
		} catch (err: unknown) {
			const error = err as {
				response?: { status?: number; data?: { message?: string } };
			};
			if (error.response?.status === 404) {
				setError(
					error.response?.data?.message ||
						"This quote has expired or is no longer valid. Please ask the business for a new one."
				);
			} else {
				setError("We couldn't load this quote. Check your connection and try again.");
			}
		} finally {
			setFetching(false);
		}
	}, [token]);

	useEffect(() => {
		fetchQuote();
	}, [fetchQuote]);
	useReconnect(() => {
		if (quote) return;
		setError(null);
		fetchQuote();
	});

	// ─── Claim quote when user logs in ──────────────────────────────────

	useEffect(() => {
		if (user && token && quote && !claimed && !paymentSuccess) {
			const claim = async () => {
				try {
					await axios.post(
						`${BASE_URL}/whatsapp-quotes/pay/${token}/claim`,
						{},
						{ headers: authHeaders() }
					);
					setClaimed(true);
				} catch {
					// Non-blocking — order might already be linked
				}
			};
			claim();
		}
	}, [user, token, quote, claimed, paymentSuccess]);

	// ─── Cleanup ────────────────────────────────────────────────────────

	const cleanupListeners = useCallback(() => {
		if (messageHandlerRef.current) {
			window.removeEventListener("message", messageHandlerRef.current);
			messageHandlerRef.current = null;
		}
		if (windowCheckRef.current) {
			clearInterval(windowCheckRef.current);
			windowCheckRef.current = null;
		}
	}, []);

	useEffect(() => cleanupListeners, [cleanupListeners]);

	// ─── Poll payment status (webhook-first approach) ───────────────────
	// After the Paystack popup closes, we poll the backend status endpoint.
	// The webhook processes the charge.success event server-side, so the
	// quote flips to "paid" without the frontend needing to call /verify.
	// If polling finds it paid, we're done. If not after ~30s, we call
	// /verify as a fallback to trigger verification manually.

	const pollStatusRef = useRef<ReturnType<typeof setInterval> | null>(null);
	const pollCountRef = useRef(0);
	const MAX_POLLS = 15; // 15 × 2s = 30s

	const stopPolling = useCallback(() => {
		if (pollStatusRef.current) {
			clearInterval(pollStatusRef.current);
			pollStatusRef.current = null;
		}
		pollCountRef.current = 0;
	}, []);

	const startPolling = useCallback(
		(reference: string) => {
			if (!token) return;
			setVerifying(true);
			setPaidReference(reference);
			cleanupListeners();
			pollCountRef.current = 0;

			pollStatusRef.current = setInterval(async () => {
				pollCountRef.current += 1;

				try {
					const res = await axios.get(`${BASE_URL}/whatsapp-quotes/pay/${token}/status`);
					if (res.data?.data?.paymentStatus === "paid") {
						stopPolling();
						setPaymentSuccess(true);
						setVerifying(false);
						setPaying(false);
						return;
					}
				} catch {
					// Network blip — keep polling
				}

				// Fallback: if webhook hasn't processed after MAX_POLLS, call /verify directly
				if (pollCountRef.current >= MAX_POLLS) {
					stopPolling();
					try {
						const verifyRes = await axios.post(
							`${BASE_URL}/whatsapp-quotes/pay/${token}/verify`,
							{ reference },
							{ headers: authHeaders() }
						);
						if (verifyRes.data.success) {
							setPaymentSuccess(true);
						} else {
							toast.error("We couldn't verify this payment. Please contact the business.");
						}
					} catch {
						toast.error(
							"Payment confirmation is taking longer than usual. If you were charged, the business will be notified automatically."
						);
					} finally {
						setVerifying(false);
						setPaying(false);
					}
				}
			}, 2000);
		},
		[token, cleanupListeners, stopPolling]
	);

	// Cleanup polling on unmount
	useEffect(() => () => stopPolling(), [stopPolling]);

	// ─── Initialize payment ─────────────────────────────────────────────

	const trimmedEmail = guestEmail.trim();
	const emailInvalid = !user && trimmedEmail.length > 0 && !EMAIL_PATTERN.test(trimmedEmail);

	const handlePay = useCallback(async () => {
		if (!token || !quote) return;
		if (emailInvalid) {
			setEmailTouched(true);
			return;
		}
		const email = user?.email || trimmedEmail || undefined;

		setPaying(true);
		setConfirmDecline(false);
		hasVerifiedRef.current = false;

		try {
			const response = await axios.post(
				`${BASE_URL}/whatsapp-quotes/pay/${token}/initialize`,
				email ? { email } : {}
			);

			if (response.data.success && response.data.data?.authorization_url) {
				paymentRefRef.current = response.data.data.reference || null;

				const windowName = `PaystackPayment_${Date.now()}`;
				paymentWindowRef.current = window.open(
					response.data.data.authorization_url,
					windowName,
					"width=600,height=700,scrollbars=yes"
				);

				if (!paymentWindowRef.current || paymentWindowRef.current.closed) {
					sessionStorage.setItem("payment_return_url", `/quote/pay/${token}`);
					window.location.href = response.data.data.authorization_url;
					return;
				}

				// When popup closes, start polling — the webhook will have
				// already verified the payment server-side in most cases.
				windowCheckRef.current = setInterval(() => {
					if (paymentWindowRef.current?.closed) {
						cleanupListeners();
						if (!hasVerifiedRef.current && paymentRefRef.current) {
							hasVerifiedRef.current = true;
							startPolling(paymentRefRef.current);
						}
					}
				}, 1000);

				// Also listen for postMessage as a fast-path
				const handleMessage = (event: MessageEvent) => {
					if (event.origin !== window.location.origin) return;
					const ref = event.data?.reference;
					if (!ref) return;

					// PAYSTACK_ERROR means the payment couldn't be checked, not that it failed:
					// that check needs a sign-in, so guests always get it. The quote's own
					// status is public, so ask that before telling the customer anything.
					if (
						event.data?.type === "PAYSTACK_SUCCESS" ||
						event.data?.type === "PAYSTACK_ERROR"
					) {
						hasVerifiedRef.current = true;
						cleanupListeners();
						startPolling(ref);
					} else if (event.data?.type === "PAYSTACK_FAILED") {
						cleanupListeners();
						setPaying(false);
						toast.error("The payment was cancelled or didn't go through. You haven't been charged.");
					}
				};

				messageHandlerRef.current = handleMessage;
				window.addEventListener("message", handleMessage);
			} else {
				throw new Error(response.data.message || "Failed to initialize payment");
			}
		} catch (err: unknown) {
			const error = err as {
				response?: { data?: { message?: string } };
				message?: string;
			};
			toast.error(
				error.response?.data?.message || error.message || "We couldn't start the payment. Please try again."
			);
			setPaying(false);
		}
	}, [token, quote, user, trimmedEmail, emailInvalid, cleanupListeners, startPolling]);

	// ─── Decline quote ──────────────────────────────────────────────────

	const handleDecline = useCallback(async () => {
		if (!token) return;
		setDeclining(true);

		try {
			await axios.post(`${BASE_URL}/whatsapp-quotes/pay/${token}/decline`);
			setQuote((prev) => (prev ? { ...prev, status: "declined" } : null));
		} catch {
			toast.error("We couldn't decline this quote. Please try again.");
		} finally {
			setDeclining(false);
			setConfirmDecline(false);
		}
	}, [token]);

	// ─── Derived state ──────────────────────────────────────────────────

	const isPayable =
		quote &&
		["pending", "viewed", "accepted"].includes(quote.status) &&
		quote.paymentStatus !== "paid";

	const isExpiredOrCancelled =
		quote && ["expired", "cancelled", "declined"].includes(quote.status);

	// ─── Loading ────────────────────────────────────────────────────────

	if (fetching || authLoading) {
		return (
			<Shell>
				<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] items-start animate-pulse" aria-busy="true" aria-label="Loading quote">
					<Card className="p-6 sm:p-8">
						<div className="h-3 w-24 bg-fill rounded mb-4" />
						<div className="h-8 w-48 bg-fill rounded mb-3" />
						<div className="h-3 w-40 bg-fill rounded mb-10" />
						<div className="space-y-4">
							<div className="h-3 w-full bg-fill rounded" />
							<div className="h-3 w-5/6 bg-fill rounded" />
							<div className="h-3 w-2/3 bg-fill rounded" />
						</div>
					</Card>
					<Card className="p-6">
						<div className="h-3 w-20 bg-fill rounded mb-5" />
						<div className="h-11 w-full bg-fill rounded-lg mb-4" />
						<div className="h-12 w-full bg-fill rounded-lg" />
					</Card>
				</div>
			</Shell>
		);
	}

	// ─── Error ──────────────────────────────────────────────────────────

	if (error && !quote) {
		return (
			<Shell>
				<StatusPanel
					tone="bad"
					icon={<WarningCircle size={24} weight="bold" />}
					title="This quote isn't available"
				>
					<p className="text-sm text-ink-2 leading-relaxed mb-6">{error}</p>
					<button onClick={() => navigate("/")} className={secondaryButton}>
						Go to Printdecore
					</button>
				</StatusPanel>
			</Shell>
		);
	}

	if (!quote) return null;

	const transactionFee = calcTransactionFee(quote.amount);
	const total = quote.amount + transactionFee;
	const totalLabel = formatCurrency(total, quote.currency);
	const merchant = quote.branchName || "the business";

	// ─── Payment success ────────────────────────────────────────────────

	if (paymentSuccess || quote.paymentStatus === "paid") {
		return (
			<Shell quote={quote}>
				<StatusPanel tone="ok" icon={<Check size={24} weight="bold" />} title="Payment received">
					<p className="text-sm text-ink-2 leading-relaxed mb-6">
						{merchant} has been notified and will start on your order.
						{!user && trimmedEmail && !emailInvalid && ` A receipt will be sent to ${trimmedEmail}.`}
					</p>

					<dl className="border-y border-line divide-y divide-line mb-6">
						<DetailRow label="Amount paid">
							<span className="font-semibold num">{totalLabel}</span>
						</DetailRow>
						<DetailRow label="Paid to">{merchant}</DetailRow>
						<DetailRow label="Quote">
							<span className="num">{quoteNumber(quote.id)}</span>
						</DetailRow>
						{paidReference && (
							<DetailRow label="Reference">
								<span className="num font-mono text-xs">{paidReference}</span>
							</DetailRow>
						)}
					</dl>

					{user ? (
						<button onClick={() => navigate("/home/history")} className={primaryButton}>
							View order history
							<ArrowRight size={16} weight="bold" />
						</button>
					) : (
						<p className="text-xs text-ink-3 leading-relaxed">
							Your payment confirmation has also been shared in your WhatsApp chat with {merchant}. You can safely close this page.
						</p>
					)}
				</StatusPanel>
			</Shell>
		);
	}

	// ─── Expired / Cancelled / Declined ─────────────────────────────────

	if (isExpiredOrCancelled) {
		const copy =
			quote.status === "expired"
				? {
						title: "This quote has expired",
						body: `Ask ${merchant} to send you an updated quote.`,
				  }
				: quote.status === "declined"
				? {
						title: "Quote declined",
						body: `${merchant} has been told you've declined. If you change your mind, ask them to send a new quote.`,
				  }
				: {
						title: "This quote was cancelled",
						body: `${merchant} has cancelled this quote. Contact them if you have any questions.`,
				  };

		return (
			<Shell quote={quote}>
				<StatusPanel
					tone="neutral"
					icon={
						quote.status === "expired" ? (
							<Clock size={24} weight="bold" />
						) : (
							<XCircle size={24} weight="bold" />
						)
					}
					title={copy.title}
				>
					<p className="text-sm text-ink-2 leading-relaxed mb-6">{copy.body}</p>
					{quote.branchPhone && (
						<a href={`tel:${quote.branchPhone}`} className={secondaryButton}>
							<Phone size={16} weight="bold" />
							Call {quote.branchName || "the business"}
						</a>
					)}
				</StatusPanel>
			</Shell>
		);
	}

	// ─── Main payment view ──────────────────────────────────────────────

	const busy = paying || verifying;

	return (
		<Shell quote={quote}>
			<div className="grid gap-6 lg:gap-8 lg:grid-cols-[minmax(0,1fr)_380px] items-start">
				{/* Summary */}
				<Card>
					<div className="px-6 pt-6 pb-6 sm:px-8 sm:pt-8 border-b border-line">
						<p className="text-sm text-ink-2 mb-1">
							Quote from <span className="text-ink font-medium">{merchant}</span>
						</p>
						<p className="text-[34px] leading-[40px] font-semibold text-ink num title-tight">
							{totalLabel}
						</p>
						<p className="text-sm text-ink-2 mt-1.5">
							{quote.expiresAt ? (
								<>Valid until {formatDate(quote.expiresAt)}</>
							) : (
								<>Issued {formatDate(quote.createdAt)}</>
							)}
						</p>
					</div>

					<dl className="px-6 sm:px-8 py-3 divide-y divide-line border-b border-line">
						<DetailRow label="Quote number">
							<span className="num">{quoteNumber(quote.id)}</span>
						</DetailRow>
						{quote.contactName && <DetailRow label="Prepared for">{quote.contactName}</DetailRow>}
						<DetailRow label="Issued">{formatDate(quote.createdAt)}</DetailRow>
					</dl>

					{/* Line items */}
					<div className="px-6 sm:px-8 pt-6 pb-6 sm:pb-8">
						<div className="flex items-center justify-between text-xs font-medium text-ink-3 uppercase tracking-wide pb-3 border-b border-line">
							<span>Description</span>
							<span>Amount</span>
						</div>

						<div className="flex items-start justify-between gap-6 py-4 border-b border-line">
							<div className="min-w-0">
								<p className="text-[15px] font-medium text-ink">{quote.category}</p>
								{quote.description && (
									<p className="text-sm text-ink-2 leading-relaxed whitespace-pre-wrap mt-1 break-words">
										{quote.description}
									</p>
								)}
							</div>
							<p className="text-[15px] text-ink num flex-shrink-0">
								{formatCurrency(quote.amount, quote.currency)}
							</p>
						</div>

						<dl className="pt-3 space-y-0.5">
							<div className="flex items-center justify-between py-1.5">
								<dt className="text-sm text-ink-2">Subtotal</dt>
								<dd className="text-sm text-ink num">{formatCurrency(quote.amount, quote.currency)}</dd>
							</div>
							<div className="flex items-center justify-between py-1.5">
								<dt className="text-sm text-ink-2">Processing fee (1.95%)</dt>
								<dd className="text-sm text-ink num">{formatCurrency(transactionFee, quote.currency)}</dd>
							</div>
							<div className="flex items-center justify-between pt-3 mt-2 border-t border-line">
								<dt className="text-[15px] font-semibold text-ink">Total due</dt>
								<dd className="text-[15px] font-semibold text-ink num">{totalLabel}</dd>
							</div>
						</dl>
					</div>
				</Card>

				{/* Payment */}
				<aside className="lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:sticky lg:top-8">
					<div ref={payCardRef}>
					<Card className="p-6">
						<h2 className="text-[15px] font-semibold text-ink mb-4">Payment</h2>

						{isPayable && (
							<>
								{user ? (
									<div className="mb-5">
										<p className="text-xs font-medium text-ink-2 mb-2">Paying as</p>
										<div className="flex items-center gap-3 px-3 py-2.5 rounded-lg bg-fill">
											<div className="w-8 h-8 rounded-full bg-ink text-page flex items-center justify-center text-xs font-semibold flex-shrink-0">
												{`${user.firstName?.[0] ?? ""}${user.lastName?.[0] ?? ""}`.toUpperCase() || "•"}
											</div>
											<div className="min-w-0">
												<p className="text-sm font-medium text-ink truncate">
													{user.firstName} {user.lastName}
												</p>
												<p className="text-xs text-ink-2 truncate">{user.email}</p>
											</div>
										</div>
									</div>
								) : (
									<div className="mb-5">
										<label htmlFor="receipt-email" className="flex items-baseline justify-between text-xs font-medium text-ink-2 mb-2">
											<span>Email for receipt</span>
											<span className="font-normal text-ink-3">Optional</span>
										</label>
										<input
											id="receipt-email"
											type="email"
											inputMode="email"
											autoComplete="email"
											value={guestEmail}
											disabled={busy}
											onChange={(e) => setGuestEmail(e.target.value)}
											onBlur={() => setEmailTouched(true)}
											placeholder="you@example.com"
											aria-invalid={emailTouched && emailInvalid}
											aria-describedby={emailTouched && emailInvalid ? "receipt-email-error" : undefined}
											className={`w-full h-11 px-3.5 bg-surface border rounded-lg text-[15px] text-ink placeholder:text-ink-3 focus:outline-none focus:border-ink transition-colors disabled:opacity-60 ${
												emailTouched && emailInvalid ? "border-bad" : "border-line-strong"
											}`}
										/>
										{emailTouched && emailInvalid ? (
											<p id="receipt-email-error" className="text-xs text-bad mt-1.5">
												Enter a valid email address, or leave this blank.
											</p>
										) : quote.contactName ? (
											<p className="text-xs text-ink-3 mt-1.5">Paying as {quote.contactName}</p>
										) : null}
									</div>
								)}

								<button onClick={handlePay} disabled={busy || declining} className={primaryButton}>
									{verifying ? (
										<>
											<Spinner />
											Confirming payment
										</>
									) : paying ? (
										<>
											<Spinner />
											Waiting for Paystack
										</>
									) : (
										<>Pay {totalLabel}</>
									)}
								</button>

								<p className="text-xs text-ink-3 text-center mt-2.5 min-h-[16px]" aria-live="polite">
									{verifying
										? "This usually takes a few seconds. Please keep this page open."
										: paying
										? "Complete the payment in the Paystack window."
										: "You'll finish on Paystack's secure payment page."}
								</p>

								{/* Decline */}
								<div className="mt-5 pt-5 border-t border-line">
									{confirmDecline ? (
										<div>
											<p className="text-sm text-ink mb-1 font-medium">Decline this quote?</p>
											<p className="text-xs text-ink-2 mb-3 leading-relaxed">
												{merchant} will be notified. You won't be able to pay with this link afterwards.
											</p>
											<div className="grid grid-cols-2 gap-2">
												<button
													onClick={() => setConfirmDecline(false)}
													disabled={declining}
													className="h-10 rounded-lg border border-line-strong text-sm font-medium text-ink hover:bg-fill transition-colors disabled:opacity-60"
												>
													Keep quote
												</button>
												<button
													onClick={handleDecline}
													disabled={declining}
													className="h-10 rounded-lg bg-bad-tint text-bad text-sm font-semibold hover:opacity-90 transition-opacity flex items-center justify-center gap-2 disabled:opacity-60"
												>
													{declining && <Spinner />}
													Decline
												</button>
											</div>
										</div>
									) : (
										<button
											onClick={() => setConfirmDecline(true)}
											disabled={busy}
											className="w-full text-sm text-ink-2 hover:text-ink transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
										>
											Decline this quote
										</button>
									)}
								</div>
							</>
						)}

						<div className="flex items-start gap-2 mt-5 pt-5 border-t border-line">
							<LockSimple size={14} weight="bold" className="text-ink-3 mt-0.5 flex-shrink-0" />
							<p className="text-xs text-ink-3 leading-relaxed">
								Payments are processed securely by Paystack. Your card details are never shared with {merchant}.
							</p>
						</div>
					</Card>
					</div>
				</aside>

				{/* Merchant */}
				{(quote.branchAddress || quote.branchEmail || quote.branchPhone) && (
					<Card className="px-6 py-5 sm:px-8 lg:col-start-1 lg:row-start-2">
						<p className="text-xs font-medium text-ink-3 uppercase tracking-wide mb-3">From</p>
						<p className="text-[15px] font-medium text-ink mb-2">{merchant}</p>
						<ul className="space-y-1.5 text-sm text-ink-2">
							{quote.branchAddress && (
								<li className="flex items-start gap-2">
									<MapPin size={16} className="mt-0.5 flex-shrink-0 text-ink-3" />
									<span>{quote.branchAddress}</span>
								</li>
							)}
							{quote.branchEmail && (
								<li className="flex items-center gap-2">
									<EnvelopeSimple size={16} className="flex-shrink-0 text-ink-3" />
									<a href={`mailto:${quote.branchEmail}`} className="hover:text-ink transition-colors truncate">
										{quote.branchEmail}
									</a>
								</li>
							)}
							{quote.branchPhone && (
								<li className="flex items-center gap-2">
									<Phone size={16} className="flex-shrink-0 text-ink-3" />
									<a href={`tel:${quote.branchPhone}`} className="hover:text-ink transition-colors num">
										{quote.branchPhone}
									</a>
								</li>
							)}
						</ul>
					</Card>
				)}
			</div>

			{/* Mobile pay bar */}
			{isPayable && !payCardVisible && (
				<div className="lg:hidden fixed inset-x-0 bottom-0 z-20 bg-surface border-t border-line px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
					<div className="flex items-center gap-4 max-w-5xl mx-auto">
						<div className="min-w-0">
							<p className="text-xs text-ink-2">Total due</p>
							<p className="text-[17px] font-semibold text-ink num truncate">{totalLabel}</p>
						</div>
						<button
							onClick={() => payCardRef.current?.scrollIntoView({ behavior: "smooth", block: "center" })}
							disabled={busy}
							className="ml-auto h-11 px-6 rounded-lg bg-brand text-gray-900 text-[15px] font-semibold hover:bg-brand-press transition-colors flex items-center gap-2 disabled:opacity-60"
						>
							{busy ? <Spinner /> : null}
							{busy ? "Processing" : "Continue to pay"}
						</button>
					</div>
				</div>
			)}
			{isPayable && <div className="h-20 lg:hidden" aria-hidden />}
		</Shell>
	);
};
