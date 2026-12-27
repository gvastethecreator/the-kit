"use client";
import "./input-otp.css";
import * as React from "react";
import { OTPInput, OTPInputSlot, OTPInputGroup } from "@ui-sdk/react/otp-input";
export {
  OTPInputGroup as InputOTPGroup,
  OTPInputSlot as InputOTPSlot,
  OTPInputSeparator as InputOTPSeparator,
} from "@ui-sdk/react/otp-input";
export function InputOTP({
  maxLength = 6,
  children,
  ...props
}: React.ComponentProps<typeof OTPInput>) {
  return (
    <OTPInput maxLength={maxLength} {...props}>
      {children ?? (
        <OTPInputGroup>
          {Array.from({ length: maxLength }, (_, index) => (
            <OTPInputSlot key={index} index={index} />
          ))}
        </OTPInputGroup>
      )}
    </OTPInput>
  );
}
