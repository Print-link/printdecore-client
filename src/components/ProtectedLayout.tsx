import { Suspense, useEffect, useState } from 'react';
import { Outlet, useNavigate, useLocation } from "react-router-dom";
import {
	SignOut,
	House,
	ClockCounterClockwise,
	MagnifyingGlass,
	Trash,
	Moon,
	Sun,
	User,
	SignIn,
	ShoppingCart,
	CaretDown,
	CaretUp,
	Storefront,
	CaretLeft,
	SquaresFour,
	BellRinging,
	BellSimple,
	FileText,
} from "@phosphor-icons/react";
import { useAuth } from "../hooks/useAuth";
import { useCart } from "../contexts/CartContext";
import { useActiveOrders } from "../hooks/useActiveOrders";
import { detachPushOnSignOut } from "../pwa/push";
import { ALERT_TEXT, useOrderAlerts } from "../hooks/useOrderAlerts";
import { PushBridge } from "./pwa/PushBridge";
import { FindShopPrompt } from "./request/FindShopPrompt";
import { InstallGuide } from "./pwa/InstallGuide";
import { useTheme } from "../contexts/ThemeContext";
import { useLocationAccess } from "../hooks/useLocationAccess";
import { LocationBanner } from "./banners/LocationBanner";
import { LocationModal } from "./modals/LocationModal";
import { Logo } from "./Logo";
import { ErrorBoundary } from "./ErrorBoundary";
import { Button, IconButton, Spinner, Tag } from "./ui";

type Tab = "home" | "categories" | "shops" | "cart" | "account" | "history" | "search" | "artworks";

const TAB_PATHS: Record<Tab, string> = {
	home: "/home",
	categories: "/home/categories",
	shops: "/home/shops",
	cart: "/home/tray",
	account: "/home/account",
	history: "/home/history",
	search: "/home/search",
	artworks: "/home/artworks",
};

const TAB_TITLES: Record<Tab, string> = {
	home: "Home",
	categories: "Categories",
	shops: "Shops",
	cart: "Cart",
	account: "Account",
	history: "My orders",
	search: "Search",
	artworks: "Art Works",
};

const tabFor = (path: string): Tab => {
	if (path.includes("/history") || path.includes("/order/") || path.includes("/quote/") || path.includes("/print-request")) return "history";
	if (path.includes("/account")) return "account";
	if (path.includes("/search")) return "search";
	if (path.includes("/artworks")) return "artworks";
	if (path.includes("/categories") || path.includes("/category/")) return "categories";
	if (path.includes("/shops")) return "shops";
	if (path.includes("/tray")) return "cart";
	return "home";
};

/** Top-level screens (tabs). Anything deeper gets a back button on phones */
const MAIN_TABS: Tab[] = ["home", "categories", "shops", "cart", "account"];
const isTopLevel = (path: string) => MAIN_TABS.map((t) => TAB_PATHS[t]).includes(path.replace(/\/$/, ""));

/** A shop's chat keeps its message box at the bottom and has a back button, so the tab bar steps aside */
const isChat = (path: string) => /\/home\/shops\/[^/]+\/assistant/.test(path);

/** Printy's own page: its chat bar (Printy AI, online) is the header, so the app's header steps aside */
const isPrintyPage = (path: string) => path.replace(/\/$/, "") === "/home/print-assistant";

/** The phone header's title for a screen */
const screenTitle = (path: string, tab: Tab): string => {
	if (/\/order\//.test(path)) return "Order";
	if (/\/print-request\//.test(path)) return "Your request";
	if (/\/quote\/confirm/.test(path)) return "Confirm price";
	if (/\/shops\/[^/]+\/products\//.test(path)) return "Product";
	if (/\/shops\/[^/]+\/assistant/.test(path)) return "Ask the shop";
	if (/\/shops\/[^/]+/.test(path)) return "Print shop";
	if (/\/product\//.test(path)) return "Product";
	if (/\/category\//.test(path)) return "Category";
	if (/\/artworks\/[^/]+/.test(path)) return "Art work";
	if (/\/print-assistant\/form/.test(path)) return "Custom quote";
	if (/\/print-assistant/.test(path)) return "Print Assistant";
	return TAB_TITLES[tab];
};

export const ProtectedLayout = () => {
	const { user, logout } = useAuth();
	const { cart, removeFromCart, getCartTotal, vendor } = useCart();
	// Orders still going: shown on Me, My orders and Print History so they're never out of sight
	const activeOrders = useActiveOrders();
	const orderBadgeUrgent = activeOrders.toPay > 0;
	const {
		hasLocation,
		needsPermission,
		permission,
		error,
		isLoading,
		requestLocation,
	} = useLocationAccess();
	const { theme, toggleTheme } = useTheme();
	const navigate = useNavigate();
	const location = useLocation();

	const [activeTab, setActiveTab] = useState<Tab>(() => tabFor(location.pathname));
	const topLevel = isTopLevel(location.pathname);
	const chat = isChat(location.pathname);
	const printyPage = isPrintyPage(location.pathname);
	const goBack = () => (window.history.length > 1 ? navigate(-1) : navigate(TAB_PATHS[activeTab]));
	// Location is optional: once skipped, don't ask again this visit
	const [locationSkipped, setLocationSkipped] = useState(() => sessionStorage.getItem("location_skipped") === "1");
	const [cartExpanded, setCartExpanded] = useState(false);

	useEffect(() => {
		setActiveTab(tabFor(location.pathname));
	}, [location.pathname]);

	const handleLogout = async () => {
		// This browser stops getting this account's order alerts
		await detachPushOnSignOut();
		logout();
		navigate("/login");
	};

	const { pushState, toggleAlerts, alertsAvailable } = useOrderAlerts();

	const handleTabChange = (tab: Tab) => {
		if (!user && tab === "history") {
			navigate("/login");
			return;
		}
		setActiveTab(tab);
		navigate(TAB_PATHS[tab]);
	};

	const handleRemoveFromCart = (itemId: string, e: React.MouseEvent) => {
		e.stopPropagation();
		removeFromCart(itemId);
	};

	const navItem = (
		tab: Tab,
		Icon: typeof House,
		label: string,
		badge?: number,
		urgent?: boolean
	) => {
		const isActive = activeTab === tab;
		return (
			<button
				onClick={() => handleTabChange(tab)}
				aria-current={isActive ? "page" : undefined}
				className={`tap w-full flex items-center gap-3 h-11 px-3 rounded-xl text-sm font-semibold ${
					isActive ? "bg-fill text-ink" : "text-ink-2 hover:bg-fill hover:text-ink"
				}`}
			>
				<Icon size={20} weight={isActive ? "fill" : "regular"} className={isActive ? "text-ink" : ""} />
				<span className="flex-1 text-left">{label}</span>
				{badge !== undefined && badge > 0 && (
					<span className={`num min-w-5 h-5 px-1.5 rounded-full text-xs font-bold flex items-center justify-center ${urgent ? "bg-bad text-white" : "bg-brand text-black"}`} title={urgent ? "An order needs paying" : "An order is ready for you"}>
						{badge}
					</span>
				)}
			</button>
		);
	};

	const tabButton = (tab: Tab, Icon: typeof House, label: string, badge?: number, urgent?: boolean, onClick?: () => void, activeOverride?: boolean) => {
		const active = activeOverride ?? activeTab === tab;
		return (
			<button
				onClick={onClick ?? (() => handleTabChange(tab))}
				className="tap relative flex flex-col items-center justify-center gap-1"
				aria-label={label}
				aria-current={active ? "page" : undefined}
			>
				<span className="relative">
					<Icon size={24} weight={active ? "fill" : "regular"} className={active ? "text-ink" : "text-ink-3"} />
					{badge !== undefined && badge > 0 && (
						<span className={`num absolute -top-1 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full text-[11px] font-bold flex items-center justify-center ring-2 ring-surface ${urgent ? "bg-bad text-white" : "bg-brand text-black"}`}>
							{badge > 9 ? "9+" : badge}
						</span>
					)}
				</span>
				<span className={`text-[11px] leading-none ${active ? "font-semibold text-ink" : "font-medium text-ink-3"}`}>{label}</span>
				{active && <span className="absolute top-0 inset-x-1/4 h-0.5 rounded-full bg-ink" aria-hidden />}
			</button>
		);
	};

	const initial = (user?.firstName?.[0] || "U").toUpperCase();
	const alertTag = (
		<Tag tone={pushState === "on" ? "ok" : pushState === "needs-install" ? "brand" : "neutral"}>
			{pushState === "on" ? "On" : pushState === "needs-install" ? "Set up" : "Off"}
		</Tag>
	);

	return (
		<div className="min-h-dvh bg-page flex">
			<LocationModal
				isOpen={needsPermission && !locationSkipped}
				permission={permission}
				error={error}
				isLoading={isLoading}
				onRequestLocation={requestLocation}
				onSkip={() => {
					sessionStorage.setItem("location_skipped", "1");
					setLocationSkipped(true);
				}}
			/>

			{/* ─── Sidebar (tablet and up) ─── */}
			<aside className="hidden md:flex sticky top-0 left-0 h-dvh w-64 bg-surface border-r border-line z-40 shrink-0 flex-col">
				<div className="flex items-center px-5 h-16 shrink-0">
					<Logo size="lg" onClick={() => navigate("/home")} className="cursor-pointer" />
				</div>

				<nav className="flex-1 px-3 pb-4 overflow-y-auto">
					<div className="space-y-0.5">
						{navItem("home", House, "Home")}
						{navItem("categories", SquaresFour, "Categories")}
						{navItem("shops", Storefront, "Shops")}
						{navItem("cart", ShoppingCart, "Cart", cart.length)}
						{navItem("search", MagnifyingGlass, "Search")}
					</div>

					<p className="px-3 pt-6 pb-2 text-xs font-semibold text-ink-3">Your account</p>
					<div className="space-y-0.5">
						{user && navItem("history", ClockCounterClockwise, "My orders", activeOrders.attention, orderBadgeUrgent)}
						{navItem("account", User, "Account")}
						<button
							onClick={() => navigate("/home/print-assistant/form")}
							className="tap w-full flex items-center gap-3 h-11 px-3 rounded-xl text-sm font-semibold text-ink-2 hover:bg-fill hover:text-ink"
						>
							<FileText size={20} />
							<span className="flex-1 text-left">Request a quote</span>
						</button>
						{user && alertsAvailable && (
							<button
								onClick={toggleAlerts}
								title={ALERT_TEXT[pushState]}
								className="tap w-full flex items-center gap-3 h-11 px-3 rounded-xl text-sm font-semibold text-ink-2 hover:bg-fill hover:text-ink"
							>
								{pushState === "on" ? <BellRinging size={20} /> : <BellSimple size={20} />}
								<span className="flex-1 text-left">Order alerts</span>
								{alertTag}
							</button>
						)}
					</div>

					{/* Cart preview */}
					{cart.length > 0 && (
						<div className="mt-6 rounded-xl border border-line overflow-hidden">
							<button onClick={() => setCartExpanded(!cartExpanded)} className="w-full flex items-center justify-between gap-2 px-3 h-11 hover:bg-fill">
								<span className="flex items-center gap-2 text-sm font-semibold text-ink">
									<ShoppingCart size={16} /> Cart · <span className="num">{cart.length}</span>
								</span>
								<span className="flex items-center gap-2">
									<span className="num text-sm font-bold text-ink">GHS {getCartTotal().toFixed(2)}</span>
									{cartExpanded ? <CaretUp size={14} className="text-ink-3" /> : <CaretDown size={14} className="text-ink-3" />}
								</span>
							</button>
							{cartExpanded && (
								<div className="border-t border-line">
									<div className="max-h-52 overflow-y-auto">
										{cart.map((item) => (
											<div key={item.id} className="flex items-center gap-2 px-3 py-2.5 border-b border-line last:border-0">
												<div className="flex-1 min-w-0">
													<p className="text-sm font-medium text-ink truncate">{item.serviceName}</p>
													<p className="num text-xs text-ink-2">
														{item.quantity} × · GHS {item.calculatedPrice.toFixed(2)}
													</p>
												</div>
												<button onClick={(e) => handleRemoveFromCart(item.id, e)} className="tap p-1.5 rounded-lg text-ink-3 hover:text-bad hover:bg-fill shrink-0" aria-label="Remove item">
													<Trash size={14} />
												</button>
											</div>
										))}
									</div>
									<div className="p-3 border-t border-line">
										{vendor && <p className="text-xs text-ink-2 mb-2 truncate">From {vendor.name}</p>}
										<Button size="md" block onClick={() => navigate("/home/tray")}>View cart</Button>
									</div>
								</div>
							)}
						</div>
					)}
				</nav>

				<div className="p-3 border-t border-line">
					{user ? (
						<>
							<div className="flex items-center gap-3 px-2 py-2">
								<span className="w-9 h-9 rounded-full bg-brand text-black flex items-center justify-center shrink-0 text-sm font-bold">{initial}</span>
								<div className="min-w-0 flex-1">
									<p className="text-sm font-semibold text-ink truncate">{user.firstName} {user.lastName}</p>
									<p className="text-xs text-ink-3 truncate">{user.email}</p>
								</div>
							</div>
							<div className="grid grid-cols-2 gap-2 mt-2">
								<Button variant="secondary" size="md" onClick={toggleTheme} icon={theme === "light" ? <Moon size={16} /> : <Sun size={16} />}>
									{theme === "light" ? "Dark" : "Light"}
								</Button>
								<Button variant="secondary" size="md" onClick={handleLogout} icon={<SignOut size={16} />}>
									Sign out
								</Button>
							</div>
						</>
					) : (
						<>
							<p className="px-1 pb-3 text-sm text-ink-2">Sign in to place orders and track them.</p>
							<Button block size="md" onClick={() => navigate("/login")} icon={<SignIn size={16} />}>Sign in</Button>
							<div className="grid grid-cols-2 gap-2 mt-2">
								<Button variant="secondary" size="md" onClick={toggleTheme} icon={theme === "light" ? <Moon size={16} /> : <Sun size={16} />}>
									{theme === "light" ? "Dark" : "Light"}
								</Button>
								<Button variant="secondary" size="md" onClick={() => navigate("/register")} icon={<User size={16} />}>
									Join
								</Button>
							</div>
						</>
					)}
				</div>
			</aside>

			{/* Main content */}
			<div className="flex-1 flex flex-col min-w-0">
				{/* ─── Phone header: title, and a back button on inner screens ─── */}
				{!printyPage && <header className="md:hidden sticky top-0 z-30 pt-safe bg-surface border-b border-line">
					<div className="h-14 px-2 flex items-center gap-1">
						{topLevel ? (
							activeTab === "home" ? (
								<div className="pl-2"><Logo size="md" onClick={() => navigate("/home")} className="cursor-pointer" /></div>
							) : (
								<h1 className="pl-2 text-xl font-bold title-tight text-ink truncate">{TAB_TITLES[activeTab]}</h1>
							)
						) : (
							<>
								<IconButton label="Back" onClick={goBack}>
									<CaretLeft size={22} weight="bold" />
								</IconButton>
								<h1 className="text-lg font-semibold text-ink truncate">{screenTitle(location.pathname, activeTab)}</h1>
							</>
						)}
						<div className="ml-auto flex items-center">
							{/* Home has its own search bar, and Search is the search */}
							{activeTab !== "search" && !(topLevel && activeTab === "home") && (
								<IconButton label="Search" onClick={() => navigate("/home/search")}>
									<MagnifyingGlass size={22} />
								</IconButton>
							)}
							<IconButton label={theme === "light" ? "Dark mode" : "Light mode"} onClick={toggleTheme}>
								{theme === "light" ? <Moon size={22} /> : <Sun size={22} />}
							</IconButton>
						</div>
					</div>
				</header>}

				{/* Top header (tablet and up) */}
				{!printyPage && (
					<header className="hidden md:flex items-center bg-surface border-b border-line sticky top-0 z-30 h-16 px-6 lg:px-8">
						<h1 className="text-xl font-bold title-tight text-ink truncate">
							{topLevel ? TAB_TITLES[activeTab] : screenTitle(location.pathname, activeTab)}
						</h1>
					</header>
				)}

				<LocationBanner hasLocation={hasLocation} needsPermission={needsPermission} onTurnOn={requestLocation} />

				{/* Page content */}
				<main className={`flex-1 bg-page ${chat ? "" : "pb-tabbar md:pb-0"}`}>
					<div key={location.pathname} className={`screen-in max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 ${printyPage ? "pb-6" : "pt-4 pb-6 md:py-6"}`}>
						{/* A crashed page keeps the menu around it, and clears when you navigate */}
						<ErrorBoundary inline resetKey={location.pathname}>
							<Suspense
								fallback={
									<div className="min-h-[50vh] flex items-center justify-center text-ink-3" role="status" aria-label="Loading">
										<Spinner className="w-6 h-6" />
									</div>
								}
							>
								<Outlet />
							</Suspense>
						</ErrorBoundary>
					</div>
				</main>
			</div>

			{/* ─── Phone tab bar ─── */}
			{!chat && (
				<nav className="md:hidden fixed bottom-0 inset-x-0 z-40 h-tabbar pb-safe bg-surface border-t border-line" aria-label="Main">
					<div className="h-16 grid grid-cols-5">
						{tabButton("home", House, "Home")}
						{tabButton("categories", SquaresFour, "Categories")}
						{tabButton("shops", Storefront, "Shops")}
						{tabButton("cart", ShoppingCart, "Cart", cart.length)}
						{tabButton(
							"account",
							User,
							"Account",
							user ? activeOrders.attention : undefined,
							orderBadgeUrgent,
							undefined,
							activeTab === "account" || activeTab === "history" || activeTab === "artworks"
						)}
					</div>
				</nav>
			)}

			<PushBridge signedIn={!!user} />
			{user && <FindShopPrompt />}
			<InstallGuide />

		</div>
	);
};
