import { useQuery } from "@tanstack/react-query";
import {
	getAgentServices,
} from "../services/orderApi";

export const useAgentServices = (
	branchId: string | undefined,
	serviceTemplateId: string | undefined
) => {
	return useQuery({
		queryKey: ["agentServices", branchId, serviceTemplateId],
		queryFn: async () => {
			if (!branchId || !serviceTemplateId) return [];
			const response = await getAgentServices(branchId, serviceTemplateId);
			return response.data || [];
		},
		enabled: !!branchId && !!serviceTemplateId,
		staleTime: 1000 * 60 * 5, // 5 minutes
	});
};

