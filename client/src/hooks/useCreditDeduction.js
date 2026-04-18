import { useMutation } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { deductCredits } from "../api/mutation";
import useStore from "../store/store";

const useCreditDeduction = () => {
  const { refreshUser } = useStore();

  const mutation = useMutation({
    mutationFn: deductCredits,
    onSuccess: async () => {
      // Refresh user data to update credits in UI
      await refreshUser();
    },
    onError: (error) => {
      console.error("Error in deducting credits:", error);
      // Only show toast if credits are insufficient
      if (error?.response?.data?.error === "INSUFFICIENT_FUNDS") {
        toast.error("Insufficient credits. Please upgrade your plan.");
      }
    },
  });

  // function to trigger the mutation
  const deductCredit = async ({ type, quantity }) => {
    try {
      await mutation.mutateAsync({ type, quantity });
    } catch (error) {
      console.error("Error during credit deduction:", error);
    }
  };

  return {
    deductCredit,
    isLoading: mutation.isLoading,
    isError: mutation.isError,
  };
};

export default useCreditDeduction;
