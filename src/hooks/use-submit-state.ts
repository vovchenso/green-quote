import { useReducer } from "react";
import type { ApiError } from "@/lib/api-client";

/** Submit state shared by the app's forms: per-field errors, a form-level message, and a busy flag. */
export interface SubmitState {
  fieldErrors: Record<string, string[] | undefined>;
  formError: string | undefined;
  submitting: boolean;
}

export type SubmitAction =
  | { type: "start" }
  | { type: "invalid"; fields: Record<string, string[]> }
  | { type: "fail"; error: Pick<ApiError, "message" | "fields"> };

export const initialSubmitState: SubmitState = {
  fieldErrors: {},
  formError: undefined,
  submitting: false,
};

export function submitReducer(_state: SubmitState, action: SubmitAction): SubmitState {
  switch (action.type) {
    case "start":
      return { fieldErrors: {}, formError: undefined, submitting: true };
    case "invalid":
      return { fieldErrors: action.fields, formError: undefined, submitting: false };
    case "fail": {
      // Field errors are shown next to their inputs; anything else is a message for the whole form.
      const { fields, message } = action.error;
      return fields
        ? { fieldErrors: fields, formError: undefined, submitting: false }
        : { fieldErrors: {}, formError: message, submitting: false };
    }
  }
}

export function useSubmitState() {
  const [state, dispatch] = useReducer(submitReducer, initialSubmitState);

  return {
    ...state,
    /** Call before sending the request: clears old errors and disables the submit button. */
    start: () => dispatch({ type: "start" }),
    /** Client-side validation failed. */
    invalid: (fields: Record<string, string[]>) => dispatch({ type: "invalid", fields }),
    /** The request failed: shows field errors, or the message when there are none. */
    fail: (error: Pick<ApiError, "message" | "fields">) => dispatch({ type: "fail", error }),
  };
}
