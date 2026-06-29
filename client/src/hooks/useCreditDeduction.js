import { useMutation } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { deductCredits } from "../api/mutation";
import useStore from "../store/store";

const useCreditDeduction = () => {
  const { refreshUser } = useStore();

  const mutation = useMutation({
    mutationFn: deductCredits,
    onSuccess: async (data, variables) => {
      // console.log(`[CREDIT DEDUCTION] ✅ Success: type=${variables.type}, quantity=${variables.quantity}, remaining=${data?.remaining?.total}`);
      await refreshUser();
    },
    onError: (error) => {
      const errData = error?.response?.data || {};
      // console.error(`[CREDIT DEDUCTION] ❌ Failed:`, {
        // error: errData.error,
        // message: errData.message,
        // details: errData.details,
        // requestPayload: error?.config?.data,
      // });
      if (errData.error === "INSUFFICIENT_FUNDS") {
        toast.error("Insufficient credits. Please upgrade your plan.");
      }
    },
  });

  // function to trigger the mutation
  const deductCredit = async ({ type, quantity }) => {
    // console.log(`[CREDIT DEDUCTION] ▶️ Starting: type=${type}, quantity=${quantity}`);
    const result = await mutation.mutateAsync({ type, quantity });
    // console.log(`[CREDIT DEDUCTION] ✔️ Completed: type=${type}, quantity=${quantity}`);
    return result;
  };

  return {
    deductCredit,
    isLoading: mutation.isPending,
    isError: mutation.isError,
  };
};

export default useCreditDeduction;
