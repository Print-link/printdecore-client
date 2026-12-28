import { useParams, useSearchParams } from "react-router-dom";
import { PageHeader } from "../components/common/PageHeader";
import { Button, EmptyState } from "../components/ui";
import { useCategories, useCategoryProducts } from "../hooks/useCategories";
import { CustomQuoteBanner, ProductGrid, ProductGridSkeleton } from "../components/catalogue/Marketplace";
import { categoryImages, tileFromSearch } from "../components/catalogue/productTiles";

/** One category's products, Printdecore's and shops' own, grouped by sub-category */
export const CatalogueCategory = () => {
	const { id } = useParams<{ id: string }>();
	const [params] = useSearchParams();
	const { data: groups = [], isLoading, isError, refetch } = useCategoryProducts(id);
	const { data: categories = [] } = useCategories();
	const images = categoryImages(categories);

	return (
		<div className="w-full max-w-5xl mx-auto">
			<PageHeader title={params.get("name") || "Category"} />
			{groups.length > 1 && (
				<div className="-mx-4 px-4 sm:mx-0 sm:px-0 mb-6 flex gap-2 overflow-x-auto hide-scrollbar">
					{groups.map((s) => (
						<a
							key={s.id}
							href={`#sub-${s.id}`}
							onClick={(e) => {
								e.preventDefault();
								document.getElementById(`sub-${s.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
							}}
							className="tap shrink-0 h-9 px-4 rounded-full border border-line-strong text-sm font-medium text-ink inline-flex items-center hover:bg-fill"
						>
							{s.name}
						</a>
					))}
				</div>
			)}
			{isLoading && <ProductGridSkeleton count={8} />}
			{isError && (
				<EmptyState title="Couldn't load products" body="Check your connection and try again." action={<Button variant="secondary" onClick={() => refetch()}>Try again</Button>} />
			)}
			{!isLoading && !isError && groups.length === 0 && <EmptyState title="Nothing here yet" body="Nothing is available in this category yet." />}
			<div className="space-y-10">
				{groups.map((s) => (
					<section key={s.id} id={`sub-${s.id}`} className="scroll-mt-32">
						<h2 className="text-xl font-bold title-tight text-ink mb-3">{s.name}</h2>
						<ProductGrid products={s.products.map((p) => tileFromSearch(p, images))} />
					</section>
				))}
			</div>
			{!isLoading && <CustomQuoteBanner className="mt-10" />}
		</div>
	);
};
