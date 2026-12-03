import { forwardRef, type ButtonHTMLAttributes } from 'react';
import {
  buttonClass,
  type ButtonSize,
  type ButtonVariant,
} from '@/components/ui/buttonStyles';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  touchTarget44?: boolean;
  touchTargetCompact?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'secondary',
    size = 'md',
    touchTarget44 = false,
    touchTargetCompact = false,
    type = 'button',
    className,
    ...props
  },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      className={buttonClass({ variant, size, touchTarget44, touchTargetCompact, className })}
      {...props}
    />
  );
});
