import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { FileMagnifyingGlass, Image as ImageIcon, SquaresFour } from "@phosphor-icons/react";
import type { Category } from "../../services/orderApi";
import type { ProductTile } from "./productTiles";
import { ghs } from "../../utils/ghs";
import { Skeleton } from "../ui";

/* ─── Products ─── */

/** A product in a grid: square photo, name, and the starting price in bold */
export const ProductCard = ({ product }: { product: ProductTile }) => {
	const navigate = useNavigate();
	return (
		<button type="button" onClick={() => navigate(product.href)} className="tap group text-left min-w-0 w-full">
			<span className="block relative aspect-square rounded-xl overflow-hidden bg-fill">
				{product.imageUrl ? (
					<img src={product.imageUrl} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
				) : (
					<span className="absolute inset-0 flex items-center justify-center text-ink-3">
						<ImageIcon size={30} />
					</span>
				)}
				{product.bestSeller && (
					<span className="absolute left-2 top-2 rounded-md bg-brand px-1.5 py-0.5 text-[11px] font-bold text-black">Best Seller</span>
				)}
			</span>
			<span className="block mt-2 text-sm leading-5 text-ink line-clamp-2">{product.name}</span>
			{product.quoteOnly ? (
				<span className="block mt-0.5 text-sm font-semibold text-ink-2">Price on request</span>
			) : product.price !== undefined ? (
				<span className="num block mt-0.5 text-ink">
					<span className="text-xs text-ink-2">From </span>
					<span className="text-[15px] font-bold">{ghs(product.price)}</span>
				</span>
			) : product.subtitle ? (
				<span className="block mt-0.5 text-xs text-ink-2 truncate">{product.subtitle}</span>
			) : null}
		</button>
	);
};

/** Products two to a row on phones, more on wider screens */
export const ProductGrid = ({ products }: { products: ProductTile[] }) => (
	<div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-3 sm:gap-x-4 gap-y-6">
		{products.map((p) => (
			<ProductCard key={p.id} product={p} />
		))}
	</div>
);

export const ProductGridSkeleton = ({ count = 4 }: { count?: number }) => (
	<div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-3 sm:gap-x-4 gap-y-6" role="status" aria-label="Loading products">
		{Array.from({ length: count }, (_, i) => (
			<div key={i}>
				<Skeleton className="aspect-square rounded-xl" />
				<Skeleton className="h-3.5 w-4/5 mt-2.5" />
				<Skeleton className="h-3.5 w-1/2 mt-2" />
			</div>
		))}
	</div>
);

/* ─── Categories ─── */

/** A category as a round photo with its name under it */
export const CategoryCircle = ({ category }: { category: Category }) => {
	const navigate = useNavigate();
	return (
		<button
			type="button"
			onClick={() => navigate(`/home/category/${category.id}?name=${encodeURIComponent(category.name)}`)}
			className="tap snap-start shrink-0 w-[76px] flex flex-col items-center gap-1.5"
		>
			<span className="relative w-16 h-16 rounded-full overflow-hidden bg-fill ring-1 ring-inset ring-line">
				{category.imageUrl ? (
					<img src={category.imageUrl} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
				) : (
					<span className="absolute inset-0 flex items-center justify-center text-ink-3">
						<SquaresFour size={24} />
					</span>
				)}
			</span>
			<span className="w-full text-center text-xs leading-4 text-ink line-clamp-2 min-h-8">{category.name}</span>
		</button>
	);
};

/** A category as a square photo tile, for the Categories page */
export const CategoryTile = ({ category }: { category: Category }) => {
	const navigate = useNavigate();
	return (
		<button
			type="button"
			onClick={() => navigate(`/home/category/${category.id}?name=${encodeURIComponent(category.name)}`)}
			className="tap group text-center min-w-0"
		>
			<span className="block relative aspect-square rounded-xl overflow-hidden bg-fill">
				{category.imageUrl ? (
					<img src={category.imageUrl} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
				) : (
					<span className="absolute inset-0 flex items-center justify-center text-ink-3">
						<SquaresFour size={28} />
					</span>
				)}
			</span>
			<span className="block mt-2 text-[13px] leading-4 font-medium text-ink line-clamp-2 min-h-8">{category.name}</span>
		</button>
	);
};

/** A small square shortcut: icon over a short title */
export const ShortcutTile = ({ icon, title, href }: { icon: ReactNode; title: string; href: string }) => {
	const navigate = useNavigate();
	return (
		<button
			type="button"
			onClick={() => navigate(href)}
			className="tap h-[76px] rounded-xl bg-fill hover:bg-fill-press flex flex-col items-center justify-center gap-2 text-ink"
		>
			<span className="text-ink">{icon}</span>
			<span className="text-xs font-medium truncate max-w-full px-2">{title}</span>
		</button>
	);
};

/* ─── Custom quote ─── */

/** For jobs that aren't in the catalogue: a request for quotation */
export const CustomQuoteBanner = ({ className = "" }: { className?: string }) => {
	const navigate = useNavigate();
	return (
		<div className={`flex items-center gap-3.5 rounded-xl bg-fill p-3.5 ${className}`}>
			<span className="w-12 h-12 shrink-0 rounded-lg bg-brand-tint text-brand-ink flex items-center justify-center">
				<FileMagnifyingGlass size={24} />
			</span>
			<span className="flex-1 min-w-0">
				<span className="block text-sm font-semibold text-ink">Can't find what you need?</span>
				<span className="block text-xs text-ink-2">Request a quote and get prices from printers.</span>
			</span>
			<button
				type="button"
				onClick={() => navigate("/home/print-assistant/form")}
				className="tap shrink-0 h-8 px-3.5 rounded-full bg-brand hover:bg-brand-press text-black text-xs font-semibold"
			>
				Get Quote
			</button>
		</div>
	);
};
