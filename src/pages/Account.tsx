import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
	ArrowUpRight,
	BellRinging,
	BellSimple,
	CaretRight,
	ChatCircleText,
	ClockCounterClockwise,
	CreditCard,
	DownloadSimple,
	FileText,
	ShieldCheck,
	Moon,
	Package,
	PaintBrush,
	Printer,
	Scroll,
	SignOut,
	Sun,
} from "@phosphor-icons/react";
import { useAuth } from "../hooks/useAuth";
import { useActiveOrders } from "../hooks/useActiveOrders";
import { useInstall } from "../hooks/usePwa";
import { ALERT_TEXT, useOrderAlerts } from "../hooks/useOrderAlerts";
import { useTheme } from "../contexts/ThemeContext";
import { detachPushOnSignOut } from "../pwa/push";
import { openInstallGuide } from "../pwa/install";
import { Button, Group, Tag } from "../components/ui";
import { DeleteAccountSheet } from "../components/DeleteAccountSheet";
import { PRIVACY_URL, TERMS_URL } from "../utils/legal";

/** A shortcut into My orders, with a count badge */
const OrderShortcut = ({ icon, label, count, onClick }: { icon: ReactNode; label: string; count?: number; onClick: () => void }) => (
	<button type="button" onClick={onClick} className="tap flex flex-col items-center gap-1.5 py-1 text-ink">
		<span className="relative">
			{icon}
			{count !== undefined && count > 0 && (
				<span className="num absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-bad text-white text-[11px] font-bold flex items-center justify-center ring-2 ring-surface">
					{count > 9 ? "9+" : count}
				</span>
			)}
		</span>
		<span className="text-xs">{label}</span>
	</button>
);

/** A settings-style row: outline icon, label, optional detail and a chevron */
const Row = ({ icon, label, sub, extra, onClick, chevron = true }: { icon: ReactNode; label: string; sub?: string; extra?: ReactNode; onClick: () => void; chevron?: boolean }) => (
	<button type="button" onClick={onClick} className="tap w-full flex items-center gap-3 pl-4 text-left text-ink hover:bg-fill-press/40">
		<span className="text-ink">{icon}</span>
		<span className="flex-1 min-w-0 flex items-center gap-3 py-3.5 pr-4 border-b border-line">
			<span className="flex-1 min-w-0">
				<span className="block text-[15px]">{label}</span>
				{sub && <span className="block truncate text-xs text-ink-2">{sub}</span>}
			</span>
			{extra}
			{chevron && <CaretRight size={16} className="text-ink-3" />}
		</span>
	</button>
);

/** The same row, opening a page on the Printdecore website */
const LinkRow = ({ icon, label, href }: { icon: ReactNode; label: string; href: string }) => (
	<a href={href} target="_blank" rel="noopener noreferrer" className="tap w-full flex items-center gap-3 pl-4 text-left text-ink hover:bg-fill-press/40">
		<span className="text-ink">{icon}</span>
		<span className="flex-1 min-w-0 flex items-center gap-3 py-3.5 pr-4 border-b border-line">
			<span className="flex-1 min-w-0 text-[15px]">{label}</span>
			<ArrowUpRight size={16} className="text-ink-3" />
		</span>
	</a>
);

/** The account: who's signed in, orders at a glance, and settings */
export const Account = () => {
	const navigate = useNavigate();
	const { user, logout } = useAuth();
	const orders = useActiveOrders();
	const { installed } = useInstall();
	const { theme, toggleTheme } = useTheme();
	const [deleting, setDeleting] = useState(false);
	const { pushState, toggleAlerts, alertsAvailable } = useOrderAlerts();
	const toHistory = () => navigate(user ? "/home/history" : "/login");
	const inProgress = orders.active.filter((a) => !a.toPay && !a.ready).length;
	const ready = orders.active.filter((a) => a.ready).length;
	const initial = (user?.firstName?.[0] || "U").toUpperCase();

	const signOut = async () => {
		// This browser stops getting this account's order alerts
		await detachPushOnSignOut();
		logout();
		navigate("/login");
	};

	return (
		<div className="w-full max-w-2xl mx-auto">
			{user ? (
				<div className="flex items-center gap-3.5 mb-6">
					<span className="w-14 h-14 rounded-full bg-gray-400 dark:bg-gray-600 text-white flex items-center justify-center shrink-0 text-xl font-semibold">{initial}</span>
					<div className="min-w-0">
						<p className="text-xl font-bold title-tight text-ink truncate">
							{user.firstName} {user.lastName}
						</p>
						<p className="text-sm text-ink-2 truncate">{user.email}</p>
					</div>
				</div>
			) : (
				<div className="mb-6">
					<p className="text-xl font-bold title-tight text-ink">Sign in to Printdecore</p>
					<p className="text-sm text-ink-2 mt-0.5">Order, pay and track your prints.</p>
					<div className="grid grid-cols-2 gap-2 mt-4">
						<Button onClick={() => navigate("/login")}>Sign in</Button>
						<Button variant="secondary" onClick={() => navigate("/register")}>Create account</Button>
					</div>
				</div>
			)}

			{user && (
				<Group className="mb-6">
					<div className="flex items-center justify-between px-4 pt-3.5">
						<p className="text-[15px] font-semibold text-ink">My orders</p>
						<button type="button" onClick={toHistory} className="tap inline-flex items-center gap-0.5 text-xs text-ink-2">
							View all <CaretRight size={12} />
						</button>
					</div>
					<div className="grid grid-cols-4 px-2 pt-3 pb-4">
						<OrderShortcut icon={<CreditCard size={26} />} label="To pay" count={orders.toPay} onClick={toHistory} />
						<OrderShortcut icon={<Printer size={26} />} label="In progress" count={inProgress} onClick={toHistory} />
						<OrderShortcut icon={<Package size={26} />} label="Ready" count={ready} onClick={toHistory} />
						<OrderShortcut icon={<ClockCounterClockwise size={26} />} label="History" onClick={toHistory} />
					</div>
				</Group>
			)}

			<Group className="mb-6 [&>*:last-child>span:last-child]:border-0">
				{user && <Row icon={<Package size={22} />} label="Orders" onClick={toHistory} />}
				<Row icon={<FileText size={22} />} label="Request a custom quote" onClick={() => navigate("/home/print-assistant/form")} />
				<Row icon={<ChatCircleText size={22} />} label="Help from the Print Assistant" onClick={() => navigate("/home/print-assistant")} />
				<Row icon={<PaintBrush size={22} />} label="Art works" onClick={() => navigate("/home/artworks")} />
			</Group>

			<Group className="mb-6 [&>*:last-child>span:last-child]:border-0">
				{user && alertsAvailable && (
					<Row
						icon={pushState === "on" ? <BellRinging size={22} /> : <BellSimple size={22} />}
						label="Order alerts"
						sub={ALERT_TEXT[pushState]}
						onClick={toggleAlerts}
						chevron={false}
						extra={<Tag tone={pushState === "on" ? "ok" : pushState === "needs-install" ? "brand" : "neutral"}>{pushState === "on" ? "On" : pushState === "needs-install" ? "Set up" : "Off"}</Tag>}
					/>
				)}
				{!installed && <Row icon={<DownloadSimple size={22} />} label="Install the app" sub="Full screen, with instant order alerts" onClick={openInstallGuide} />}
				<Row
					icon={theme === "light" ? <Moon size={22} /> : <Sun size={22} />}
					label="Appearance"
					onClick={toggleTheme}
					chevron={false}
					extra={<span className="text-sm text-ink-2">{theme === "light" ? "Light" : "Dark"}</span>}
				/>
			</Group>

			<Group className="mb-6 [&>*:last-child>span:last-child]:border-0">
				<LinkRow icon={<ShieldCheck size={22} />} label="Privacy policy" href={PRIVACY_URL} />
				<LinkRow icon={<Scroll size={22} />} label="Terms of service" href={TERMS_URL} />
			</Group>

			{user && (
				<Group className="mb-4">
					<button type="button" onClick={signOut} className="tap w-full flex items-center justify-center gap-2 px-4 py-3.5 text-bad text-[15px] font-semibold">
						<SignOut size={20} /> Sign out
					</button>
				</Group>
			)}
			{user && (
				<button type="button" onClick={() => setDeleting(true)} className="tap block mx-auto mb-4 px-4 py-2 text-sm text-ink-2 underline underline-offset-2">
					Delete account
				</button>
			)}
			<DeleteAccountSheet open={deleting} onClose={() => setDeleting(false)} />
		</div>
	);
};
