import { useQuery } from "@tanstack/react-query";
import { getCategoryProducts, getShoppingCategories } from "../services/serviceSearchApi";

/** Categories with something to buy. Shops switch products on and off, so not kept for long. */
export const useCategories = () =>
	useQuery({
		queryKey: ["shoppingCategories"],
		queryFn: getShoppingCategories,
		staleTime: 1000 * 60,
	});

export const useCategoryProducts = (categoryId: string | undefined) =>
	useQuery({
		queryKey: ["categoryProducts", categoryId],
		queryFn: () => getCategoryProducts(categoryId!),
		enabled: !!categoryId,
		staleTime: 1000 * 60,
	});
