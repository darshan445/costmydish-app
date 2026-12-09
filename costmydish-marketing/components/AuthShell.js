import Image from 'next/image';

export function AuthShell({ title, description, children }) {
  return (
    <div className="px-4 py-16 sm:px-6">
      <div className="mx-auto max-w-md">
        <div className="text-center">
          <Image
            src="/logo.png"
            alt="CostMyDish"
            width={64}
            height={64}
            className="mx-auto rounded-full"
          />
          <h1 className="mt-6 text-2xl font-extrabold text-text sm:text-3xl">{title}</h1>
          {description ? (
            <p className="mt-3 text-sm leading-relaxed text-text-secondary">{description}</p>
          ) : null}
        </div>

        <div className="mt-8 rounded-2xl border border-border bg-surface p-6 shadow-sm">{children}</div>
      </div>
    </div>
  );
}

export function AuthButton({ href, children, variant = 'primary', type = 'button', disabled, onClick }) {
  const base =
    'inline-flex w-full items-center justify-center rounded-full px-6 py-3 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-60';
  const styles =
    variant === 'primary'
      ? 'bg-primary text-white shadow-md hover:bg-primary-dark'
      : 'border border-border bg-surface text-text hover:border-primary/30';

  if (href) {
    return (
      <a href={href} className={`${base} ${styles}`}>
        {children}
      </a>
    );
  }

  return (
    <button type={type} disabled={disabled} onClick={onClick} className={`${base} ${styles}`}>
      {children}
    </button>
  );
}

export function AuthField({
  id,
  label,
  type = 'text',
  value,
  onChange,
  autoComplete,
  placeholder,
  error,
  autoFocus,
  trailing,
}) {
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold text-text">
        {label}
      </label>
      <div
        className={`mt-2 flex items-center rounded-xl border bg-surface transition focus-within:ring-2 ${
          error
            ? 'border-red-400 focus-within:ring-red-100'
            : 'border-border focus-within:border-primary focus-within:ring-primary/20'
        }`}
      >
        <input
          id={id}
          type={type}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          placeholder={placeholder}
          autoFocus={autoFocus}
          aria-invalid={error ? true : undefined}
          aria-describedby={errorId}
          className="min-h-11 w-full rounded-xl bg-transparent px-4 py-3 text-sm text-text outline-none placeholder:text-text-secondary/60"
        />
        {trailing}
      </div>
      {error ? (
        <p id={errorId} className="mt-1.5 text-xs text-red-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Password field with a show / hide toggle. */
export function AuthPasswordField({ visible, onToggle, ...props }) {
  return (
    <AuthField
      {...props}
      type={visible ? 'text' : 'password'}
      trailing={
        <button
          type="button"
          onClick={onToggle}
          className="min-h-11 shrink-0 px-4 text-xs font-semibold text-text-secondary transition hover:text-primary"
          aria-label={visible ? 'Hide password' : 'Show password'}
        >
          {visible ? 'Hide' : 'Show'}
        </button>
      }
    />
  );
}

/** Tells people the web account and the phone app account are the same. */
export function SameAccountNote({ appStoreHref, playStoreHref }) {
  return (
    <div className="mt-6 rounded-2xl border border-primary/15 bg-primary/5 p-5 text-center">
      <p className="text-sm font-bold text-primary-dark">One account for web, iPhone and Android</p>
      <p className="mt-1.5 text-xs leading-relaxed text-text-secondary">
        Use the same email and password in the CostMyDish app. Your dishes and ingredients stay in sync.
      </p>
      <div className="mt-4 flex flex-col justify-center gap-2 sm:flex-row">
        <a
          href={appStoreHref}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-full border border-border bg-surface px-4 py-2 text-xs font-bold text-text transition hover:border-primary/30"
        >
          App Store
        </a>
        <a
          href={playStoreHref}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-full border border-border bg-surface px-4 py-2 text-xs font-bold text-text transition hover:border-primary/30"
        >
          Google Play
        </a>
      </div>
    </div>
  );
}

export function AuthMessage({ variant = 'error', children }) {
  const styles =
    variant === 'success'
      ? 'border-primary/20 bg-primary/5 text-primary-dark'
      : 'border-red-200 bg-red-50 text-red-700';

  return (
    <p className={`rounded-xl border px-4 py-3 text-sm ${styles}`} role="alert">
      {children}
    </p>
  );
}

export function AuthLoading({ label = 'Verifying link…' }) {
  return (
    <div className="flex items-center justify-center gap-3 py-8 text-sm text-text-secondary" role="status">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      {label}
    </div>
  );
}

/** "Continue with Google" plus an "or" divider above the email form. */
export function GoogleAuthButton({ onClick, busy, label = 'Continue with Google' }) {
  return (
    <div className="mb-5">
      <button
        type="button"
        onClick={onClick}
        disabled={busy}
        className="inline-flex min-h-11 w-full items-center justify-center gap-3 rounded-full border border-border bg-surface px-6 py-3 text-sm font-bold text-text transition hover:border-primary/30 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <svg aria-hidden="true" viewBox="0 0 48 48" className="h-5 w-5">
          <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
          <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
          <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
          <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
        </svg>
        {busy ? 'Opening Google…' : label}
      </button>
      <div className="mt-5 flex items-center gap-3 text-xs font-semibold uppercase tracking-wider text-text-secondary">
        <span className="h-px flex-1 bg-border" />
        or with email
        <span className="h-px flex-1 bg-border" />
      </div>
    </div>
  );
}
