import { forwardRef, type ButtonHTMLAttributes } from 'react';
import {
  dangerButtonClass,
  type DangerButtonSize,
} from '@/components/ui/buttonStyles';

export interface DangerButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  size?: DangerButtonSize;
  touchTarget44?: boolean;
  touchTargetCompact?: boolean;
}

export const DangerButton = forwardRef<HTMLButtonElement, DangerButtonProps>(function DangerButton(
  {
    size = 'xs',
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
      className={dangerButtonClass({ size, touchTarget44, touchTargetCompact, className })}
      {...props}
    />
  );
});
