import React from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, RefreshCw } from 'lucide-react';

// Shown instead of numbers or lists while data loads or after it failed to
// load. Admin screens must never fill that gap with placeholder data.
function AdminLoadNotice({ status, message, onRetry, className = '' }) {
  const { t } = useTranslation();

  if (status === 'loading') {
    return (
      <p className={`rounded-2xl bg-white/70 px-4 py-3 text-base font-bold text-slate-500 ${className}`} role="status">
        {t('admin.loadingData')}
      </p>
    );
  }

  return (
    <div
      className={`flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-rose-800 sm:flex-row sm:items-center sm:justify-between ${className}`}
      role="alert"
    >
      <p className="flex items-start gap-2 text-base font-bold">
        <AlertTriangle className="mt-0.5 h-5 w-5 flex-none" aria-hidden="true" />
        <span>{message || t('admin.loadError')}</span>
      </p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex min-h-10 flex-none items-center justify-center gap-2 rounded-full bg-rose-600 px-4 py-2 text-base font-black text-white transition hover:bg-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:ring-offset-2"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          {t('admin.retry')}
        </button>
      ) : null}
    </div>
  );
}

export default AdminLoadNotice;
