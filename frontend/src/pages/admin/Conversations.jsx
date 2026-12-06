import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Clock3,
  Eye,
  MessageSquareText,
  RefreshCw,
  Search,
  Sparkles,
  UserRound,
  X,
} from 'lucide-react';
import AdminPageHeader from '../../components/admin/AdminPageHeader.jsx';
import AdminHeroVisual from '../../components/admin/AdminHeroVisual.jsx';
import i18n from '../../i18n/index.js';

import { apiRequest } from '../../services/apiClient.js';
import { reviewConversation } from '../../services/adminApi.js';

const request = apiRequest;

function normalizeDate(value) {
  if (!value) return null;
  if (typeof value === 'string') return value;
  if (value._seconds) return new Date(value._seconds * 1000).toISOString();
  if (value.seconds) return new Date(value.seconds * 1000).toISOString();
  return value;
}

function formatDate(value) {
  const normalized = normalizeDate(value);
  if (!normalized) return i18n.t('admin.conversations.dateUnknown');

  return new Intl.DateTimeFormat('he-IL', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(normalized));
}

function statusLabel(conversation) {
  if (conversation.reviewStatus === 'approved' || conversation.reviewStatus === 'rejected') {
    return i18n.t('admin.conversations.statusReviewed');
  }
  if (conversation.status) return conversation.status;
  if (conversation.isArchived) return i18n.t('admin.conversations.statusArchived');
  return i18n.t('admin.conversations.statusPending');
}

function statusClass(status) {
  if (status === 'נבדקה' || status === i18n.t('admin.conversations.statusReviewed')) return 'border-emerald-100 bg-emerald-50 text-emerald-700';
  if (status === 'דורשת תשומת לב' || status === i18n.t('admin.conversations.statusNeedsAttention')) return 'border-amber-100 bg-amber-50 text-amber-700';
  if (status === 'בארכיון' || status === i18n.t('admin.conversations.statusArchived')) return 'border-slate-200 bg-slate-100 text-slate-600';
  return 'border-violet-100 bg-violet-50 text-violet-700';
}

function conversationCardClass(count) {
  if (count === 3) {
    return 'w-full flex-none';
  }

  return 'w-full flex-none md:basis-[calc(50%_-_0.5rem)]';
}

function previewFromConversation(conversation) {
  if (conversation.preview) return conversation.preview;
  if (conversation.lastMessage) return conversation.lastMessage;

  const messages = Array.isArray(conversation.messages) ? conversation.messages : [];
  const lastMessage = messages[messages.length - 1];
  const text = lastMessage?.text || lastMessage?.transcribedText;

  return text || conversation.title || i18n.t('admin.conversations.openToSeeDetails');
}

function normalizeConversation(rawConversation, studentNamesById = {}) {
  const studentName =
    rawConversation.studentName ||
    rawConversation.userName ||
    studentNamesById[rawConversation.userId] ||
    rawConversation.userId ||
    i18n.t('admin.conversations.student');

  return {
    id: rawConversation.id,
    userId: rawConversation.userId || '',
    studentName,
    title: rawConversation.title || i18n.t('admin.conversations.conversation'),
    level: rawConversation.level || 'A1',
    status: statusLabel(rawConversation),
    preview: previewFromConversation(rawConversation),
    updatedAt: normalizeDate(rawConversation.updatedAt || rawConversation.startedAt),
    messagesCount:
      rawConversation.messagesCount ||
      (Array.isArray(rawConversation.messages) ? rawConversation.messages.length : 0),
    messages: Array.isArray(rawConversation.messages) ? rawConversation.messages : [],
    isArchived: rawConversation.isArchived === true,
  };
}

function SummaryCard({ icon: Icon, label, value }) {
  return (
    <article className="rounded-[24px] border border-violet-100/70 bg-white/80 p-4 shadow-[0_12px_30px_rgba(109,40,217,0.09)] backdrop-blur transition hover:-translate-y-1 hover:bg-white hover:shadow-[0_18px_40px_rgba(109,40,217,0.14)]">
      <div className="flex items-center justify-between gap-3">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-50 text-violet-700">
          <Icon className="h-6 w-6" aria-hidden="true" />
        </span>
        <span className="text-3xl font-black text-slate-950">{value}</span>
      </div>
      <p className="mt-4 text-sm font-black text-slate-700">{label}</p>
    </article>
  );
}

function ReviewButton({ onClick }) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-violet-600 px-4 py-2 text-sm font-black text-white shadow-button transition hover:-translate-y-0.5 hover:bg-violet-700 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:ring-offset-2"
    >
      <Eye className="h-4 w-4" aria-hidden="true" />
      {t('admin.conversations.viewReviewBtn')}
    </button>
  );
}

function ConversationCard({ conversation, conversationCount, onReview }) {
  const { t } = useTranslation();
  const status = statusLabel(conversation);

  return (
    <article className={`rounded-[24px] border border-white/80 bg-white/90 p-4 shadow-[0_18px_42px_rgba(109,40,217,0.12)] transition hover:-translate-y-1 hover:shadow-[0_24px_56px_rgba(124,58,237,0.16)] ${conversationCardClass(conversationCount)}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-black text-violet-700">{t('admin.conversations.student')}</p>
          <h2 className="mt-1 break-words text-xl font-black leading-tight text-slate-950">
            {conversation.studentName}
          </h2>
        </div>
        <span className={`shrink-0 rounded-full border px-3 py-1 text-xs font-black ${statusClass(status)}`}>
          {status}
        </span>
      </div>

      <div className="mt-4 rounded-[18px] bg-violet-50/70 p-3">
        <p className="text-xs font-black text-violet-700">{conversation.title}</p>
        <p className="mt-1 text-sm font-semibold leading-6 text-slate-700">
          {conversation.preview}
        </p>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 text-sm font-bold text-slate-600">
        <span className="rounded-2xl bg-white/80 px-3 py-2 shadow-[inset_0_0_0_1px_rgba(221,214,254,0.65)]">
          {t('admin.conversations.levelPrefix')}{conversation.level}
        </span>
        <span className="rounded-2xl bg-white/80 px-3 py-2 shadow-[inset_0_0_0_1px_rgba(221,214,254,0.65)]">
          {t('admin.conversations.messagesPrefix')}{conversation.messagesCount}
        </span>
      </div>

      <p className="mt-3 text-xs font-bold text-slate-500">
        {formatDate(conversation.updatedAt)}
      </p>

      <div className="mt-4">
        <ReviewButton onClick={() => onReview(conversation)} />
      </div>
    </article>
  );
}

function ConversationReviewModal({
  onApprove,
  conversation,
  error,
  loading,
  note,
  onClose,
  onNoteChange,
  onReject,
}) {
  const { t } = useTranslation();
  if (!conversation) {
    return null;
  }

  const status = statusLabel(conversation);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-3 backdrop-blur-sm sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="conversation-review-title"
      dir="rtl"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-[2rem] border border-white/80 bg-white shadow-[0_30px_90px_rgba(15,23,42,0.28)]">
        <div className="flex items-start justify-between gap-4 border-b border-violet-100 bg-[linear-gradient(135deg,#F3ECFF_0%,#FFFFFF_65%,#F8F2FF_100%)] p-4 sm:p-6">
          <div>
            <p className="inline-flex rounded-full bg-violet-100 px-3 py-1 text-xs font-black text-violet-700">
              {t('admin.conversations.reviewBadge')}
            </p>
            <h2
              id="conversation-review-title"
              className="mt-3 text-2xl font-black leading-tight text-slate-950 sm:text-3xl"
            >
              {conversation.title}
            </h2>
            <p className="mt-2 text-sm font-bold text-slate-600">
              {conversation.studentName} · {formatDate(conversation.updatedAt)}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-violet-100 bg-white text-violet-700 shadow-sm transition hover:bg-violet-50 focus:outline-none focus:ring-2 focus:ring-violet-500"
            aria-label={t('admin.conversations.closeReviewModal')}
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-y-auto p-4 sm:p-6">
          {loading ? (
            <div className="flex min-h-[180px] items-center justify-center rounded-[24px] bg-violet-50/70 text-sm font-black text-violet-700">
              {t('admin.conversations.loadingConversationDetails')}
            </div>
          ) : (
            <>
              {error ? (
                <div className="mb-4 rounded-2xl border border-rose-100 bg-rose-50 p-4 text-sm font-bold leading-6 text-rose-700">
                  {error}
                </div>
              ) : null}

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl bg-violet-50/80 p-4">
                  <p className="text-xs font-black text-violet-700">{t('admin.conversations.level')}</p>
                  <p className="mt-1 text-2xl font-black text-slate-950">{conversation.level}</p>
                </div>
                <div className="rounded-2xl bg-violet-50/80 p-4">
                  <p className="text-xs font-black text-violet-700">{t('admin.conversations.status')}</p>
                  <span className={`mt-2 inline-flex rounded-full border px-3 py-1 text-xs font-black ${statusClass(status)}`}>
                    {status}
                  </span>
                </div>
                <div className="rounded-2xl bg-violet-50/80 p-4">
                  <p className="text-xs font-black text-violet-700">{t('admin.conversations.messages')}</p>
                  <p className="mt-1 text-2xl font-black text-slate-950">
                    {conversation.messagesCount}
                  </p>
                </div>
              </div>

              {/* Chat messages */}
              {Array.isArray(conversation.messages) && conversation.messages.length > 0 ? (
                <div className="mt-4 rounded-[24px] border border-violet-100 bg-white p-4">
                  <p className="mb-3 text-sm font-black text-violet-700">{t('admin.conversations.chatHistory')}</p>
                  <div className="flex max-h-64 flex-col gap-2 overflow-y-auto">
                    {conversation.messages.map((msg, idx) => {
                      const isUser = msg.sender === 'user' || msg.role === 'user';
                      return (
                        <div
                          key={idx}
                          className={`rounded-2xl px-4 py-3 text-sm font-semibold leading-6 ${
                            isUser
                              ? 'ml-8 bg-violet-600 text-white'
                              : 'mr-8 bg-violet-50 text-slate-800'
                          }`}
                        >
                          {msg.text || msg.content || msg.textHe || ''}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              <label className="mt-4 block rounded-[24px] border border-violet-100 bg-violet-50/70 p-4 text-sm font-black text-violet-800">
                {t('admin.conversations.adminNotes')}
                <textarea
                  value={note}
                  onChange={(event) => onNoteChange(event.target.value)}
                  placeholder={t('admin.conversations.notesPlaceholder')}
                  className="mt-2 min-h-24 w-full resize-none rounded-2xl border border-violet-100 bg-white p-3 text-sm font-semibold leading-6 text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
                />
              </label>

              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={onApprove}
                  className="inline-flex min-h-11 items-center justify-center rounded-full bg-violet-600 px-4 py-2 text-sm font-black text-white shadow-button transition hover:bg-violet-700"
                >
                  {t('admin.conversations.approveBtn')}
                </button>
                <button
                  type="button"
                  onClick={onReject}
                  className="inline-flex min-h-11 items-center justify-center rounded-full border border-violet-100 bg-white px-4 py-2 text-sm font-black text-violet-700 transition hover:bg-violet-50"
                >
                  {t('admin.conversations.rejectBtn')}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Conversations() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const [conversations, setConversations] = useState([]);
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [conversationLoading, setConversationLoading] = useState(false);
  const [conversationError, setConversationError] = useState('');
  const [isReviewOpen, setIsReviewOpen] = useState(false);
  const [reviewNote, setReviewNote] = useState('');
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');

  const loadConversations = async () => {
    try {
      setLoading(true);
      setError('');

      const [conversationData, usersData] = await Promise.all([
        request('/admin/conversations?reviewStatus=pending&page=1&limit=50'),
        request('/admin/users'),
      ]);

      const studentNamesById = (usersData.users || []).reduce((names, user) => {
        if (user.role === 'student') {
          names[user.id] = user.name || user.email || user.id;
        }

        return names;
      }, {});

      const normalizedConversations = (conversationData.conversations || []).map(
        (conversation) => normalizeConversation(conversation, studentNamesById),
      );

      setConversations(normalizedConversations);
    } catch (loadError) {
      // Show the failure; never substitute sample conversations.
      setConversations([]);
      setError(loadError.message || t('admin.loadError'));
    } finally {
      setLoading(false);
    }
  };

  const openConversation = async (conversation) => {
    setSelectedConversation(conversation);
    setConversationError('');
    setReviewNote('');
    setIsReviewOpen(true);

    try {
      setConversationLoading(true);
      setError('');

      const data = await request(`/admin/conversations/${conversation.id}`);
      setSelectedConversation(
        normalizeConversation({
          ...conversation,
          ...data.conversation,
          studentName: conversation.studentName,
          status: data.conversation?.status || conversation.status,
        }),
      );
    } catch (openError) {
      setConversationError(openError.message || t('admin.conversations.errorLoadingDetails'));
      setSelectedConversation(conversation);
    } finally {
      setConversationLoading(false);
    }
  };

  const completeConversationReview = async (conversation, action) => {
    if (!conversation) {
      return;
    }

    const nextConversations = conversations.filter(
      (item) => item.id !== conversation.id,
    );

    // This used to swallow the error (the endpoint did not exist), so no
    // review was ever saved. Now the conversation leaves the queue only once
    // the server has stored the decision.
    try {
      setConversationError('');
      await reviewConversation(conversation.id, action, reviewNote);
    } catch (reviewError) {
      setConversationError(t('admin.actionFailed', { message: reviewError.message }));
      return;
    }

    setConversations(nextConversations);
    setSelectedConversation(nextConversations[0] || null);
    setIsReviewOpen(false);
    setReviewNote('');
  };

  useEffect(() => {
    loadConversations();
  }, []);

  // Auto-open modal when chatId is passed as query param (e.g. from notifications)
  useEffect(() => {
    const chatId = searchParams.get('chatId');
    if (!chatId || loading || conversations.length === 0) return;

    const match = conversations.find((c) => c.id === chatId);
    if (match) {
      openConversation(match);
    } else {
      // Chat not in list yet — fetch directly
      openConversation({ id: chatId, title: '...', studentName: '', level: '', messages: [], messagesCount: 0 });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, loading, conversations.length]);

  const filteredConversations = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    if (!normalizedQuery) {
      return conversations;
    }

    return conversations.filter((conversation) =>
      `${conversation.studentName} ${conversation.title} ${conversation.level} ${conversation.status} ${conversation.preview}`
        .toLowerCase()
        .includes(normalizedQuery),
    );
  }, [conversations, query]);

  const pendingCount = conversations.filter(
    (conversation) => conversation.status === 'ממתינה לבדיקה',
  ).length;
  const reviewedCount = conversations.filter(
    (conversation) => conversation.status === 'נבדקה',
  ).length;

  return (
    <main className="min-h-screen overflow-x-hidden bg-[radial-gradient(circle_at_12%_8%,rgba(221,214,254,0.54),transparent_30%),linear-gradient(180deg,#FBF8FF_0%,#FFF8FC_48%,#F4EEFF_100%)] px-3 py-3 text-slate-900 md:px-6 md:py-8 lg:px-8">
      <div className="mx-auto w-full max-w-7xl pb-12" dir="rtl">
        <AdminPageHeader icon={MessageSquareText} label={t('admin.conversations.pageHeader')} />

<section
          className="relative mt-8 overflow-hidden rounded-[24px] border border-violet-100/70 bg-white/75 shadow-[0_16px_42px_rgba(109,40,217,0.1)] md:mt-10 md:rounded-[28px]"
          style={{ maxHeight: '140px' }}
        >
          <div className="flex h-full min-h-[140px] items-stretch" dir="ltr">
            <div className="relative w-[34%] shrink-0 overflow-hidden" aria-hidden="true">
              <AdminHeroVisual type="conversations" />
            </div>
            <div className="flex flex-1 flex-col justify-center text-right" style={{ paddingLeft: '4px', paddingRight: '20px' }} dir="rtl">
              <p className="inline-flex w-full items-center justify-start gap-2 text-xs font-black text-violet-700 mb-1 text-right">
                <MessageSquareText className="h-4 w-4" aria-hidden="true" />
                {t('admin.conversations.heroBadge')}
              </p>
              <h1 className="text-2xl font-black leading-tight text-slate-950 md:text-3xl">{t('admin.conversations.heroTitle')}</h1>
              <p className="mt-1 text-sm font-semibold text-slate-600">{t('admin.conversations.heroSubtitle')}</p>
              
            </div>
          </div>
        </section>

        {error ? (
          <div className="mt-5 rounded-2xl border border-violet-100 bg-violet-50/80 p-4 text-sm font-bold leading-6 text-violet-800">
            {error}
          </div>
        ) : null}

        <section className="mt-5">
          <div className="rounded-[2rem] border border-white/70 bg-white/90 p-4 shadow-[0_22px_60px_rgba(91,33,182,0.11)] backdrop-blur sm:p-6">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="text-xl font-black text-slate-950">{t('admin.conversations.listTitle')}</h2>
                <p className="mt-1 text-sm font-semibold text-slate-500">
                  {loading ? t('admin.conversations.loadingConversations') : `${filteredConversations.length}${t('admin.conversations.showingConversations')}`}
                </p>
              </div>

              <label className="relative block w-full lg:w-80">
                <span className="sr-only">{t('admin.conversations.searchAria')}</span>
                <Search
                  className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-violet-500"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={t('admin.conversations.searchPlaceholder')}
                  className="h-12 w-full rounded-full border border-violet-100 bg-violet-50/70 py-3 pl-4 pr-12 text-right text-sm font-bold text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-violet-400 focus:bg-white focus:ring-4 focus:ring-violet-100"
                />
              </label>
            </div>

            <div className="mt-5 flex flex-wrap justify-center gap-4 lg:hidden">
              {filteredConversations.map((conversation) => (
                <ConversationCard
                  key={conversation.id}
                  conversation={conversation}
                  conversationCount={filteredConversations.length}
                  onReview={openConversation}
                />
              ))}
            </div>

            <div className="mt-5 hidden overflow-hidden rounded-[1.5rem] border border-violet-100/70 shadow-[0_14px_34px_rgba(109,40,217,0.08)] lg:block">
              <table className="w-full border-collapse bg-white/95 text-right">
                <thead>
                  <tr className="bg-violet-50/80 text-sm font-black text-violet-800">
                    <th className="px-4 py-4">{t('admin.conversations.table.student')}</th>
                    <th className="px-4 py-4">{t('admin.conversations.table.date')}</th>
                    <th className="px-4 py-4">{t('admin.conversations.table.level')}</th>
                    <th className="px-4 py-4">{t('admin.conversations.table.status')}</th>
                    <th className="px-4 py-4">{t('admin.conversations.table.summary')}</th>
                    <th className="px-4 py-4">{t('admin.conversations.table.action')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredConversations.map((conversation) => {
                    const status = statusLabel(conversation);

                    return (
                      <tr
                        key={conversation.id}
                        className="border-t border-violet-100/70 align-top transition hover:bg-violet-50/40"
                      >
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-3">
                            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-violet-50 text-violet-700">
                              <UserRound className="h-5 w-5" aria-hidden="true" />
                            </span>
                            <div>
                              <p className="font-black text-slate-950">{conversation.studentName}</p>
                              <p className="text-xs font-bold text-slate-500">{conversation.title}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4 text-sm font-bold text-slate-600">
                          {formatDate(conversation.updatedAt)}
                        </td>
                        <td className="px-4 py-4">
                          <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-black text-violet-700">
                            {conversation.level}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <span className={`inline-flex rounded-full border px-3 py-1 text-xs font-black ${statusClass(status)}`}>
                            {status}
                          </span>
                        </td>
                        <td className="max-w-sm px-4 py-4 text-sm font-semibold leading-6 text-slate-600">
                          {conversation.preview}
                        </td>
                        <td className="px-4 py-4">
                          <ReviewButton onClick={() => openConversation(conversation)} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {!loading && filteredConversations.length === 0 ? (
              <div className="mt-5 rounded-[24px] border border-violet-100 bg-white/90 p-8 text-center text-sm font-bold text-slate-500 shadow-[0_14px_36px_rgba(109,40,217,0.1)]">
                {t('admin.conversations.noConversations')}
              </div>
            ) : null}
          </div>
        </section>

        <ConversationReviewModal
          onApprove={() => completeConversationReview(selectedConversation, 'approve')}
          conversation={isReviewOpen ? selectedConversation : null}
          error={conversationError}
          loading={conversationLoading}
          note={reviewNote}
          onClose={() => setIsReviewOpen(false)}
          onNoteChange={setReviewNote}
          onReject={() => completeConversationReview(selectedConversation, 'reject')}
        />
      </div>
    </main>
  );
}

export default Conversations;
