import { describe, expect, it } from "vitest";
import { initialSubmitState, submitReducer, type SubmitState } from "@/hooks/use-submit-state";

const failedState: SubmitState = {
  fieldErrors: { email: ["Taken"] },
  formError: "Old message",
  submitting: false,
};

describe("submitReducer", () => {
  it("starts idle with no errors", () => {
    expect(initialSubmitState).toEqual({
      fieldErrors: {},
      formError: undefined,
      submitting: false,
    });
  });

  it("start clears previous errors and marks the form as submitting", () => {
    expect(submitReducer(failedState, { type: "start" })).toEqual({
      fieldErrors: {},
      formError: undefined,
      submitting: true,
    });
  });

  it("invalid shows client-side field errors without submitting", () => {
    const fields = { address: ["Enter your full address"] };

    expect(submitReducer(failedState, { type: "invalid", fields })).toEqual({
      fieldErrors: fields,
      formError: undefined,
      submitting: false,
    });
  });

  it("fail with field errors shows them next to the inputs", () => {
    const submitting = submitReducer(initialSubmitState, { type: "start" });
    const fields = { downPayment: ["Down payment must be less than the system price"] };

    expect(
      submitReducer(submitting, { type: "fail", error: { message: "Invalid input", fields } }),
    ).toEqual({
      fieldErrors: fields,
      formError: undefined,
      submitting: false,
    });
  });

  it("fail without field errors shows the message for the whole form", () => {
    const submitting = submitReducer(initialSubmitState, { type: "start" });

    expect(
      submitReducer(submitting, { type: "fail", error: { message: "Server unreachable" } }),
    ).toEqual({
      fieldErrors: {},
      formError: "Server unreachable",
      submitting: false,
    });
  });
});
