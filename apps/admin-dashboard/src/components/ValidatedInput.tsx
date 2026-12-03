import type { ComponentPropsWithoutRef } from "react";

type Props = Omit<
  ComponentPropsWithoutRef<"input">,
  "onInvalid" | "onInput"
> & {
  validationMessage: string;
};

// Native validation bubbles follow the browser language. Supply the dashboard's
// English copy while preserving native constraints, focus and form submission.
export function ValidatedInput({ validationMessage, ...props }: Props) {
  return (
    <input
      {...props}
      onInvalid={(event) =>
        event.currentTarget.setCustomValidity(validationMessage)
      }
      onInput={(event) => event.currentTarget.setCustomValidity("")}
    />
  );
}
