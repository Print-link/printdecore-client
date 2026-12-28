import { FileText, PaintBrush, Storefront } from "@phosphor-icons/react";
import { useCategories } from "../hooks/useCategories";
import { CategoryTile, ShortcutTile } from "../components/catalogue/Marketplace";
import { Button, EmptyState, SectionHeader, Skeleton } from "../components/ui";

/** Every category as a photo tile, and the other places to shop */
export const Categories = () => {
	const { data: categories = [], isLoading, isError, refetch } = useCategories();

	return (
		<div className="w-full max-w-5xl mx-auto">
			{isError ? (
				<EmptyState title="Couldn't load categories" body="Check your connection and try again." action={<Button variant="secondary" onClick={() => refetch()}>Try again</Button>} />
			) : !isLoading && categories.length === 0 ? (
				<EmptyState title="Nothing here yet" body="Products will show here once shops add them." />
			) : (
				<div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-x-3 sm:gap-x-4 gap-y-5">
					{isLoading
						? Array.from({ length: 9 }, (_, i) => (
								<div key={i}>
									<Skeleton className="aspect-square rounded-xl" />
									<Skeleton className="h-3 w-3/4 mx-auto mt-2.5" />
								</div>
							))
						: categories.map((c) => <CategoryTile key={c.id} category={c} />)}
				</div>
			)}

			<section className="mt-9">
				<SectionHeader title="More to shop" className="mb-3" />
				<div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
					<ShortcutTile icon={<Storefront size={22} />} title="Print Shops" href="/home/shops" />
					<ShortcutTile icon={<PaintBrush size={22} />} title="Art Works" href="/home/artworks" />
					<ShortcutTile icon={<FileText size={22} />} title="Custom Quote" href="/home/print-assistant/form" />
				</div>
			</section>
		</div>
	);
};
