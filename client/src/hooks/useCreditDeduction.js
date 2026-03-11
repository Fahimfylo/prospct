import { useMutation } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { deductCredits } from "../api/mutation";
import useStore from "../store/store";

const useCreditDeduction = () => {
  const { addNotification } = useStore();

  const mutation = useMutation({
    mutationFn: deductCredits,
    onSuccess: () => {
      addNotification({
        title: "Credits deducted",
        message: "Your credits were successfully deducted.",
        type: "success",
      });
    },
    onError: (error) => {
      console.error("Error in deducting credits:", error);
      toast.error("Error deducting credits. Please try again.");
      addNotification({
        title: "Credit deduction failed",
        message: error?.message || "Failed to deduct credits.",
        type: "error",
      });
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
