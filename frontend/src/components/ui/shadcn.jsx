import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import { cva } from 'class-variance-authority';
import { X, Youtube, Facebook, Instagram, Music2 } from 'lucide-react';
import { cn, getPlatformTheme } from '../../lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
  {
    variants: {
      variant: {
        default: 'btn-primary-ink shadow-xs',
        brand: 'btn-primary-ink shadow-xs',
        secondary:
          'bg-zinc-800 text-zinc-100 border border-zinc-700 hover:bg-zinc-700/80',
        outline:
          'border border-zinc-700 bg-transparent text-zinc-200 hover:bg-zinc-800/60',
        ghost: 'bg-transparent text-zinc-400 hover:bg-zinc-800/60 hover:text-zinc-100',
        destructive:
          'btn-solid bg-rose-600 text-white hover:bg-rose-500 border border-rose-500/40',
        success:
          'btn-solid bg-emerald-600 text-white hover:bg-emerald-500 border border-emerald-500/40',
      },
      size: {
        sm: 'h-8 px-3 text-[11px]',
        md: 'h-9 px-3.5 text-xs',
        lg: 'h-10 px-5 text-sm',
        icon: 'h-8 w-8 p-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'md',
    },
  }
);

export const Button = React.forwardRef(function Button(
  { className, variant, size, ...props },
  ref
) {
  return (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
});

export function Card({ className, ...props }) {
  return (
    <div
      className={cn(
        'rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-100 shadow-xs',
        className
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }) {
  return (
    <div
      className={cn('flex flex-col space-y-1 p-5 pb-3', className)}
      {...props}
    />
  );
}

export function CardTitle({ className, ...props }) {
  return (
    <h3
      className={cn('text-sm font-semibold tracking-tight text-zinc-100', className)}
      {...props}
    />
  );
}

export function CardDescription({ className, ...props }) {
  return (
    <p className={cn('text-xs text-zinc-400', className)} {...props} />
  );
}

export function CardContent({ className, ...props }) {
  return <div className={cn('p-5 pt-2', className)} {...props} />;
}

export function Badge({ className, variant = 'default', ...props }) {
  const styles = {
    default: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30',
    brand: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30',
    secondary: 'bg-zinc-800 text-zinc-300 border-zinc-700',
    success: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    warning: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    danger: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
    info: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
    violet: 'bg-violet-500/15 text-violet-400 border-violet-500/30',
    outline: 'bg-transparent text-zinc-300 border-zinc-700',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
        styles[variant] || styles.default,
        className
      )}
      {...props}
    />
  );
}

export function PlatformBadge({ platform, className, showIcon = true }) {
  const pt = getPlatformTheme(platform);
  const Icon =
    pt.id === 'YOUTUBE'
      ? Youtube
      : pt.id === 'FACEBOOK'
        ? Facebook
        : pt.id === 'INSTAGRAM'
          ? Instagram
          : Music2;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
        pt.pill,
        className
      )}
    >
      {showIcon && <Icon className="w-3 h-3" />}
      {pt.label}
    </span>
  );
}

export const Input = React.forwardRef(function Input({ className, ...props }, ref) {
  return (
    <input
      ref={ref}
      className={cn(
        'flex h-9 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 disabled:opacity-50',
        className
      )}
      {...props}
    />
  );
});

export const Textarea = React.forwardRef(function Textarea({ className, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      className={cn(
        'flex min-h-[84px] w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 disabled:opacity-50',
        className
      )}
      {...props}
    />
  );
});

export const Select = React.forwardRef(function Select({ className, children, ...props }, ref) {
  return (
    <select
      ref={ref}
      className={cn(
        'flex h-9 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 disabled:opacity-50',
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
});

// Radix Tabs
export const Tabs = TabsPrimitive.Root;

export const TabsList = React.forwardRef(function TabsList({ className, ...props }, ref) {
  return (
    <TabsPrimitive.List
      ref={ref}
      className={cn(
        'inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 p-1',
        className
      )}
      {...props}
    />
  );
});

export const TabsTrigger = React.forwardRef(function TabsTrigger({ className, ...props }, ref) {
  return (
    <TabsPrimitive.Trigger
      ref={ref}
      className={cn(
        'tab-pill-active inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold text-zinc-400 transition-colors hover:text-zinc-100 data-[state=active]:bg-indigo-600 data-[state=active]:text-white cursor-pointer',
        className
      )}
      {...props}
    />
  );
});

export const TabsContent = TabsPrimitive.Content;

// Radix Dialog / Modal
export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

export function DialogContent({ className, children, ...props }) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs" />
      <DialogPrimitive.Content
        className={cn(
          'fixed left-1/2 top-1/2 z-50 w-[95vw] max-w-3xl max-h-[88vh] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl focus:outline-none',
          className
        )}
        {...props}
      >
        {children}
        <DialogPrimitive.Close className="absolute right-4 top-4 rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer">
          <X className="w-4 h-4" />
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export function DialogHeader({ className, ...props }) {
  return <div className={cn('mb-4 space-y-1 pr-8', className)} {...props} />;
}

export function DialogTitle({ className, ...props }) {
  return (
    <DialogPrimitive.Title
      className={cn('text-base font-semibold tracking-tight text-zinc-100', className)}
      {...props}
    />
  );
}

export function DialogDescription({ className, ...props }) {
  return (
    <DialogPrimitive.Description
      className={cn('text-xs text-zinc-400', className)}
      {...props}
    />
  );
}
