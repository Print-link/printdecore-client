import axios from "axios";
import type { ApiResponse } from "./api";
import { BASE_URL, handleApiError } from "./orderApi";

/** A product the customer can start setting up, with where it sits in the catalogue */
export interface ServiceSearchResult {
	serviceTemplateId: string;
	name: string;
	subCategoryId: string;
	subCategoryName: string;
	categoryId: string;
	categoryName: string;
	startingPrice?: number;
	quoteOnRequest: boolean;
	popular: boolean;
	/** Set on a shop's own product: it's ordered from this shop, at its price */
	shop?: { id: string; name: string };
	agentServiceId?: string;
}

/** A category with something to buy in it */
export interface ShoppingCategory {
	id: string;
	name: string;
	description?: string;
	imageUrl?: string;
	productCount: number;
}

export interface CategoryGroup {
	id: string;
	name: string;
	products: ServiceSearchResult[];
}

/** Categories that have products, Printdecore's or a shop's own */
export const getShoppingCategories = async () => {
	try {
		const response = await axios.get<ApiResponse<ShoppingCategory[]>>(`${BASE_URL}/marketplace/categories`);
		return response.data.data ?? [];
	} catch (error) {
		return handleApiError(error, "Couldn't load categories");
	}
};

/** One category's products, by sub-category */
export const getCategoryProducts = async (categoryId: string) => {
	try {
		const response = await axios.get<ApiResponse<CategoryGroup[]>>(`${BASE_URL}/marketplace/categories/${encodeURIComponent(categoryId)}/products`);
		return response.data.data ?? [];
	} catch (error) {
		return handleApiError(error, "Couldn't load products");
	}
};

/**
 * Search what the customer types. No query → popular products; pageBased → document printing.
 * withShops: for shopping, shops' own products come with their shop and its price.
 */
export const searchServices = async (params: { q?: string; pageBased?: boolean; limit?: number; withShops?: boolean }) => {
	try {
		const response = await axios.get<ApiResponse<ServiceSearchResult[]>>(`${BASE_URL}/service-templates/search`, {
			params: { ...params, pageBased: params.pageBased ? "true" : undefined, withShops: params.withShops ? "true" : undefined },
		});
		return response.data.data ?? [];
	} catch (error) {
		return handleApiError(error, "Couldn't search");
	}
};
