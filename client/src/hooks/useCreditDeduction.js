import { useMutation } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { deductCredits } from "../api/mutation";

const useCreditDeduction = () => {
  const mutation = useMutation({
    mutationFn: deductCredits,
    onSuccess: () => {},
    onError: (error) => {
      console.error("Error in deducting credits:", error);
      toast.error("Error deducting credits. Please try again.");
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
