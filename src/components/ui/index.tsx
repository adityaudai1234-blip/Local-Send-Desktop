import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Copy,
  Check,
  Info,
  Loader2,
  RefreshCw,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { AppErrorDetails, DesktopNotificationItem } from '../../types/desktop';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
}

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 hover:bg-neutral-800 dark:hover:bg-neutral-200 border border-transparent',
  secondary:
    'bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 hover:bg-neutral-200 dark:hover:bg-neutral-700 border border-neutral-200 dark:border-neutral-700',
  outline:
    'bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-200 border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800',
  ghost:
    'bg-transparent text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 border border-transparent',
  danger:
    'bg-rose-600 text-white hover:bg-rose-500 border border-transparent',
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: 'px-2.5 py-1.5 text-xs gap-1.5 rounded-lg',
  md: 'px-3.5 py-2 text-xs gap-2 rounded-lg',
  lg: 'px-4 py-2.5 text-sm gap-2 rounded-xl',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  leftIcon,
  disabled,
  className = '',
  children,
  type = 'button',
  ...rest
}) => {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-medium transition-colors disabled:opacity-45 disabled:pointer-events-none ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]} ${className}`}
      {...rest}
    >
      {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" /> : leftIcon}
      {children}
    </button>
  );
};

interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  variant?: ButtonVariant;
  size?: 'sm' | 'md';
}

export const IconButton: React.FC<IconButtonProps> = ({
  label,
  variant = 'ghost',
  size = 'md',
  className = '',
  children,
  type = 'button',
  ...rest
}) => {
  const pad = size === 'sm' ? 'p-1.5 rounded-md' : 'p-2 rounded-lg';
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={`inline-flex items-center justify-center transition-colors disabled:opacity-45 ${BUTTON_VARIANTS[variant]} ${pad} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
};

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

export const Card: React.FC<CardProps> = ({
  padding = 'md',
  className = '',
  children,
  ...rest
}) => {
  const pads = {
    none: '',
    sm: 'p-3.5',
    md: 'p-5',
    lg: 'p-6',
  };
  return (
    <div
      className={`rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 ${pads[padding]} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
};

type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info';

const BADGE_TONES: Record<BadgeTone, string> = {
  neutral: 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border-neutral-200/70 dark:border-neutral-700',
  success: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
  warning: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20',
  danger: 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20',
  info: 'bg-cyan-500/10 text-cyan-700 dark:text-cyan-400 border-cyan-500/20',
};

export const Badge: React.FC<{
  tone?: BadgeTone;
  children: React.ReactNode;
  className?: string;
}> = ({ tone = 'neutral', children, className = '' }) => (
  <span
    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-medium ${BADGE_TONES[tone]} ${className}`}
  >
    {children}
  </span>
);

export const StatusIndicator: React.FC<{
  status: 'online' | 'offline' | 'connecting' | 'warning' | 'error';
  label: string;
  pulse?: boolean;
}> = ({ status, label, pulse = false }) => {
  const dotColor =
    status === 'online'
      ? 'bg-emerald-500'
      : status === 'connecting'
        ? 'bg-cyan-500'
        : status === 'warning'
          ? 'bg-amber-500'
          : status === 'error'
            ? 'bg-rose-500'
            : 'bg-neutral-400';

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300">
      <span
        aria-hidden="true"
        className={`w-2 h-2 rounded-full ${dotColor} ${pulse ? 'animate-pulse' : ''}`}
      />
      <span>{label}</span>
    </span>
  );
};

export const ProgressBar: React.FC<{
  value: number;
  max?: number;
  tone?: 'info' | 'success' | 'warning' | 'danger';
  label?: string;
}> = ({ value, max = 100, tone = 'info', label }) => {
  const clamped = Math.min(100, Math.max(0, Math.round((value / Math.max(1, max)) * 100)));
  const fill =
    tone === 'success'
      ? 'bg-emerald-500'
      : tone === 'warning'
        ? 'bg-amber-500'
        : tone === 'danger'
          ? 'bg-rose-500'
          : 'bg-cyan-500';

  return (
    <div
      role="progressbar"
      aria-label={label || 'Progress'}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
      className="w-full h-2 rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden"
    >
      <div
        className={`h-full transition-all duration-300 ${fill}`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
};

export interface DropdownOption {
  value: string;
  label: string;
}

export const Dropdown: React.FC<{
  label?: string;
  ariaLabel: string;
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  className?: string;
}> = ({ label, ariaLabel, value, options, onChange, className = '' }) => (
  <div className={`inline-flex items-center gap-2 ${className}`}>
    {label && <span className="text-xs text-neutral-500 shrink-0">{label}</span>}
    <select
      aria-label={ariaLabel}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 focus:outline-hidden"
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  </div>
);

export const Tooltip: React.FC<{
  content: string;
  children: React.ReactNode;
}> = ({ content, children }) => (
  <span className="group/tip relative inline-flex items-center">
    {children}
    <span
      role="tooltip"
      className="pointer-events-none opacity-0 group-hover/tip:opacity-100 group-focus-within/tip:opacity-100 transition-opacity absolute left-1/2 -translate-x-1/2 bottom-full mb-1.5 z-50 whitespace-nowrap px-2 py-1 rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-[11px] font-medium shadow-md"
    >
      {content}
    </span>
  </span>
);

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="p-10 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30 flex flex-col items-center justify-center text-center">
    <div className="w-11 h-11 rounded-xl bg-neutral-200/60 dark:bg-neutral-800 flex items-center justify-center text-neutral-500 dark:text-neutral-400 mb-3">
      {icon}
    </div>
    <h4 className="text-sm font-semibold text-neutral-900 dark:text-white">{title}</h4>
    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 max-w-md">{description}</p>
    {action && <div className="mt-4 flex flex-wrap items-center justify-center gap-2">{action}</div>}
  </div>
);

export const LoadingState: React.FC<{
  title?: string;
  description?: string;
  rows?: number;
}> = ({ title = 'Loading workspace data...', description, rows = 3 }) => (
  <div
    role="status"
    aria-live="polite"
    className="p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/50 space-y-3"
  >
    <div className="flex items-center gap-2.5 text-xs font-medium text-neutral-700 dark:text-neutral-300">
      <Loader2 className="w-4 h-4 animate-spin text-cyan-500" />
      <span>{title}</span>
    </div>
    {description && <p className="text-xs text-neutral-500">{description}</p>}
    <div className="space-y-2 animate-pulse">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="h-3 rounded bg-neutral-200/70 dark:bg-neutral-800/80" style={{ width: `${92 - idx * 14}%` }} />
      ))}
    </div>
  </div>
);

export const ErrorState: React.FC<{
  error: AppErrorDetails;
  onRetry?: () => void;
  onDismiss?: () => void;
}> = ({ error, onRetry, onDismiss }) => {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const payload = `${error.title} (${error.code || 'ERR'})\n${error.message}\nSuggestion: ${error.suggestion}\nDetails: ${error.rawDetails || ''}`;
    try {
      await navigator.clipboard.writeText(payload);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      role="alert"
      className="p-4 rounded-xl border border-rose-500/35 bg-rose-500/10 text-xs space-y-2"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="font-semibold text-rose-800 dark:text-rose-200">{error.title}</h4>
              {error.code && (
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-700 dark:text-rose-300">
                  {error.code}
                </span>
              )}
            </div>
            <p className="text-rose-700 dark:text-rose-300 mt-0.5">{error.message}</p>
            <p className="text-neutral-700 dark:text-neutral-300 mt-1">
              <span className="font-medium">Suggested fix:</span> {error.suggestion}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {error.retryable && onRetry && (
            <Button size="sm" variant="outline" onClick={onRetry} leftIcon={<RefreshCw className="w-3 h-3" />}>
              Retry
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            onClick={handleCopy}
            leftIcon={copied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
          >
            {copied ? 'Copied' : 'Copy'}
          </Button>
          {onDismiss && (
            <IconButton label="Dismiss error" size="sm" onClick={onDismiss}>
              <X className="w-3.5 h-3.5" />
            </IconButton>
          )}
        </div>
      </div>

      {error.rawDetails && (
        <div>
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="text-[11px] font-medium text-rose-700 dark:text-rose-300 hover:underline"
          >
            {expanded ? 'Hide technical diagnostics' : 'Show technical diagnostics'}
          </button>
          {expanded && (
            <pre className="mt-1.5 p-2.5 rounded-lg bg-white/80 dark:bg-neutral-950/70 border border-rose-500/20 font-mono text-[11px] text-neutral-700 dark:text-neutral-300 overflow-x-auto whitespace-pre-wrap">
              {error.rawDetails}
            </pre>
          )}
        </div>
      )}
    </div>
  );
};

export interface BreadcrumbItem {
  label: string;
  onClick?: () => void;
}

export const PageHeader: React.FC<{
  title: string;
  description?: string;
  breadcrumbs?: BreadcrumbItem[];
  actions?: React.ReactNode;
}> = ({ title, description, breadcrumbs, actions }) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div className="space-y-1">
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-[11px] text-neutral-500">
          {breadcrumbs.map((crumb, idx) => (
            <React.Fragment key={idx}>
              {idx > 0 && <ChevronRight className="w-3 h-3 text-neutral-400" />}
              {crumb.onClick ? (
                <button
                  type="button"
                  onClick={crumb.onClick}
                  className="hover:text-neutral-900 dark:hover:text-white transition-colors"
                >
                  {crumb.label}
                </button>
              ) : (
                <span className="text-neutral-700 dark:text-neutral-300 font-medium">{crumb.label}</span>
              )}
            </React.Fragment>
          ))}
        </nav>
      )}
      <h2 className="text-lg font-semibold text-neutral-900 dark:text-white tracking-tight">{title}</h2>
      {description && <p className="text-xs text-neutral-500 dark:text-neutral-400">{description}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
  </div>
);

export const SearchInput: React.FC<{
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  focusSignal?: number;
  shortcutHint?: string;
  className?: string;
}> = ({
  value,
  onChange,
  placeholder = 'Search...',
  ariaLabel = 'Search',
  focusSignal = 0,
  shortcutHint,
  className = '',
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (focusSignal > 0) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [focusSignal]);

  return (
    <div className={`relative flex-1 ${className}`}>
      <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-2.5 pointer-events-none" />
      <input
        ref={inputRef}
        type="text"
        aria-label={ariaLabel}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full pl-9 pr-14 py-2 text-xs rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-hidden"
      />
      {value ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => onChange('')}
          className="absolute right-2.5 top-2 p-0.5 rounded text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      ) : (
        shortcutHint && (
          <kbd className="hidden sm:inline-block absolute right-2.5 top-2 px-1.5 py-0.5 text-[10px] font-mono rounded bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-400">
            {shortcutHint}
          </kbd>
        )
      )}
    </div>
  );
};

export const FilterPanel: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div
    className={`p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/60 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 ${className}`}
  >
    {children}
  </div>
);

export interface TabDefinition {
  id: string;
  label: string;
  count?: number;
  icon?: React.ReactNode;
}

export const Tabs: React.FC<{
  tabs: TabDefinition[];
  activeId: string;
  onChange: (id: string) => void;
  ariaLabel?: string;
}> = ({ tabs, activeId, onChange, ariaLabel = 'View tabs' }) => (
  <div
    role="tablist"
    aria-label={ariaLabel}
    className="flex flex-wrap items-center gap-1 p-1 bg-neutral-100 dark:bg-neutral-900 rounded-lg w-fit border border-neutral-200/70 dark:border-neutral-800 text-xs"
  >
    {tabs.map((tab) => {
      const active = tab.id === activeId;
      return (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={active}
          onClick={() => onChange(tab.id)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium transition-colors ${
            active
              ? 'bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white shadow-xs'
              : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
          }`}
        >
          {tab.icon}
          <span>{tab.label}</span>
          {tab.count !== undefined && tab.count > 0 && (
            <span className="font-mono tabular-nums text-[11px] text-cyan-600 dark:text-cyan-400">
              ({tab.count})
            </span>
          )}
        </button>
      );
    })}
  </div>
);

export const SettingsSection: React.FC<{
  title: string;
  description?: string;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  children: React.ReactNode;
}> = ({ title, description, icon, badge, children }) => (
  <Card className="space-y-4">
    <div className="flex items-start justify-between gap-3">
      <div>
        <h3 className="text-sm font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
          {icon}
          <span>{title}</span>
        </h3>
        {description && (
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">{description}</p>
        )}
      </div>
      {badge}
    </div>
    <div className="space-y-3">{children}</div>
  </Card>
);

export const Toast: React.FC<{
  notification: DesktopNotificationItem;
  onDismiss: () => void;
  onOpenInbox?: () => void;
}> = ({ notification, onDismiss, onOpenInbox }) => (
  <div
    role="status"
    aria-live="polite"
    className="fixed bottom-6 right-6 z-50 max-w-sm w-full p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white/95 dark:bg-neutral-900/95 backdrop-blur-md shadow-xl flex items-start gap-3 text-xs animate-in slide-in-from-bottom-3"
  >
    {notification.level === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />}
    {notification.level === 'error' && <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />}
    {notification.level === 'warning' && <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />}
    {notification.level === 'info' && <Info className="w-4 h-4 text-cyan-500 shrink-0 mt-0.5" />}

    <div className="flex-1 min-w-0">
      <h5 className="font-semibold text-neutral-900 dark:text-white leading-tight">
        {notification.title}
      </h5>
      <p className="text-neutral-500 dark:text-neutral-400 mt-0.5 line-clamp-2">{notification.body}</p>
      {onOpenInbox && (
        <button
          type="button"
          onClick={onOpenInbox}
          className="mt-1.5 text-[11px] font-medium text-cyan-600 dark:text-cyan-400 hover:underline"
        >
          Open Notification Center
        </button>
      )}
    </div>

    <IconButton label="Dismiss notification" size="sm" onClick={onDismiss}>
      <X className="w-3.5 h-3.5" />
    </IconButton>
  </div>
);
