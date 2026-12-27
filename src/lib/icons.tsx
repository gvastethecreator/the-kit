import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Minus,
  MoreHorizontal,
  X,
  Eye,
  EyeOff,
  Lock,
  LockOpen,
  Plus,
  LoaderCircle,
  CircleCheck,
  CircleX,
} from "lucide-react";
import type { LucideProps } from "lucide-react";
const icons = {
  "alert-circle": AlertCircle,
  check: Check,
  "chevron-down": ChevronDown,
  "chevron-left": ChevronLeft,
  "chevron-right": ChevronRight,
  "chevron-up": ChevronUp,
  copy: Copy,
  minus: Minus,
  "more-horizontal": MoreHorizontal,
  x: X,
  eye: Eye,
  "eye-off": EyeOff,
  lock: Lock,
  "lock-open": LockOpen,
  plus: Plus,
  "loader-circle": LoaderCircle,
  "circle-check": CircleCheck,
  "circle-x": CircleX,
};
export function AppIcon({ name, ...props }: LucideProps & { name: keyof typeof icons }) {
  const Icon = icons[name];
  return <Icon aria-hidden="true" size={16} {...props} />;
}
