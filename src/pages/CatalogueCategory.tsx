import { useParams, useSearchParams } from "react-router-dom";
import { PageHeader } from "../components/common/PageHeader";
import { EmptyState } from "../components/ui";
import { useCategories, useSubCategories } from "../hooks/useCategories";
import { useServiceTemplates } from "../hooks/useServices";
import type { SubCategory } from "../services/orderApi";
import { CustomQuoteBanner, ProductGrid, ProductGridSkeleton } from "../components/catalogue/Marketplace";
import { tileFromTemplate } from "../components/catalogue/productTiles";

/** Printdecore's catalogue for one category: its products in a grid, grouped by sub-category */
export const CatalogueCategory = () => {
	const { id } = useParams<{ id: string }>();
	const [params] = useSearchParams();
	const { data: subCategories, isLoading } = useSubCategories(id);
	const { data: categories = [] } = useCategories();
	const categoryImage = categories.find((c) => c.id === id)?.imageUrl;

	return (
		<div className="w-full max-w-5xl mx-auto">
			<PageHeader title={params.get("name") || "Category"} />
			{(subCategories?.length ?? 0) > 1 && (
				<div className="-mx-4 px-4 sm:mx-0 sm:px-0 mb-6 flex gap-2 overflow-x-auto hide-scrollbar">
					{subCategories!.map((s) => (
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
			{!isLoading && !subCategories?.length && <EmptyState title="Nothing here yet" body="Nothing is available in this category yet." />}
			<div className="space-y-10">
				{subCategories?.map((s) => <SubCategorySection key={s.id} subCategory={s} fallbackImage={categoryImage} />)}
			</div>
			{!isLoading && <CustomQuoteBanner className="mt-10" />}
		</div>
	);
};

const SubCategorySection = ({ subCategory, fallbackImage }: { subCategory: SubCategory; fallbackImage?: string }) => {
	const { data: templates, isLoading } = useServiceTemplates(subCategory.id);
	if (!isLoading && !templates?.length) return null;
	return (
		<section id={`sub-${subCategory.id}`} className="scroll-mt-32">
			<h2 className="text-xl font-bold title-tight text-ink mb-3">{subCategory.name}</h2>
			{isLoading ? <ProductGridSkeleton count={4} /> : <ProductGrid products={(templates ?? []).map((t) => tileFromTemplate(t, fallbackImage))} />}
		</section>
	);
};
