import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowDownWideNarrow,
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  CircleAlert,
  Clock3,
  ExternalLink,
  LoaderCircle,
  Newspaper,
  RefreshCw,
  Search,
  ShieldAlert,
} from 'lucide-react';
import {
  getCyberNews,
  type KevItem,
  type NewsArticle,
  type NewsProviderStatus,
  type NewsQuery,
  type NewsResponse,
  type NewsSourceFilter,
} from '../../lib/backendApi';

const PAGE_SIZE = 20;

const CATEGORY_LABELS: Record<string, string> = {
  'application-security': 'Application Security',
  'ai-security': 'AI Security',
  'cyber-attack': 'Cyber Attacks',
  'data-breach': 'Data Breaches',
  'exploited-cves': 'Exploited CVEs',
  'government-security': 'Government Security Advisories',
  hacking: 'Hacking Incidents',
  malware: 'Malware',
  'network-security': 'Network Security',
  phishing: 'Phishing',
  ransomware: 'Ransomware',
  'threat-intelligence': 'Threat Intelligence',
  'vulnerability-disclosures': 'Vulnerability Disclosures',
  'zero-day': 'Zero-Day Vulnerabilities',
};

const PROVIDER_LABELS: Record<NewsSourceFilter, string> = {
  all: 'All public feeds',
  securitytabs: 'SecurityTabs',
  resilience: 'Resilience Intel',
  cisa: 'CISA KEV',
};

interface PageState {
  securityCursor: string | null;
  resilienceOffset: number;
  kevOffset: number;
  securityDone: boolean;
  resilienceDone: boolean;
}

const initialPageState: PageState = {
  securityCursor: null,
  resilienceOffset: 0,
  kevOffset: 0,
  securityDone: false,
  resilienceDone: false,
};

function formatDate(value: string | null | undefined): string {
  if (!value) return 'Date unavailable';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? 'Date unavailable'
    : new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'UTC',
      }).format(parsed);
}

function categoryName(value: string): string {
  return CATEGORY_LABELS[value] ?? value.replace(/-/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function providerTone(status: NewsProviderStatus['status']): string {
  if (status === 'ok' || status === 'cached') return 'text-emerald-300';
  if (status === 'stale') return 'text-amber-300';
  if (status === 'not_requested' || status === 'search_not_supported') return 'text-slate-400';
  return 'text-rose-300';
}

function nextPageState(response: NewsResponse): PageState {
  return {
    securityCursor: response.next_security_cursor,
    resilienceOffset: response.next_resilience_offset ?? 0,
    kevOffset: response.next_kev_offset ?? 0,
    securityDone: response.security_done,
    resilienceDone: response.resilience_done,
  };
}

function NewsCard({ article }: { article: NewsArticle }) {
  return (
    <article className="group rounded-2xl border border-white/10 bg-white/[0.035] p-5 transition-colors hover:border-cyan-300/30 hover:bg-white/[0.055]">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[11px] font-medium uppercase tracking-[0.14em] text-slate-400">
        <span className="text-cyan-200">{article.publisher}</span>
        <span aria-hidden="true" className="text-slate-600">/</span>
        <span>{formatDate(article.published_at)}</span>
        {article.is_kev && (
          <span className="rounded-full border border-rose-300/25 bg-rose-400/10 px-2 py-1 text-[10px] text-rose-200">
            CISA KEV
          </span>
        )}
      </div>
      <h2 className="mt-3 text-lg font-semibold leading-snug text-white sm:text-xl">
        <a
          href={article.url}
          target="_blank"
          rel="noopener noreferrer"
          className="outline-none transition-colors hover:text-cyan-200 focus-visible:text-cyan-200"
        >
          {article.title}
          <ExternalLink className="ml-2 inline h-4 w-4 align-[-2px] text-slate-500 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />
        </a>
      </h2>
      {article.description && (
        <p className="mt-3 max-w-3xl whitespace-pre-line text-sm leading-6 text-slate-300">
          {article.description}
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {article.categories.map((category) => (
          <span
            key={category}
            className="rounded-md border border-white/10 bg-black/20 px-2 py-1 text-[10px] font-medium uppercase tracking-wider text-slate-300"
          >
            {categoryName(category)}
          </span>
        ))}
        {article.cve_ids.map((cve) => (
          <span key={cve} className="font-mono text-[10px] text-amber-200">{cve}</span>
        ))}
      </div>
      <p className="mt-4 text-[11px] text-slate-500">
        Reporting and article content belong to {article.publisher}.
      </p>
    </article>
  );
}

function VulnerabilityCard({ item }: { item: KevItem }) {
  return (
    <li className="border-b border-white/[0.07] py-3 last:border-0">
      <a
        href={item.url}
        target="_blank"
        rel="noopener noreferrer"
        className="group block rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/70"
      >
        <span className="font-mono text-xs font-semibold text-rose-200 group-hover:text-rose-100">
          {item.cve_id}
        </span>
        <span className="mt-1 block text-sm font-medium leading-snug text-slate-200 group-hover:text-white">
          {item.name}
        </span>
        <span className="mt-1 block text-[11px] text-slate-500">
          {item.vendor} · added {item.date_added}
        </span>
      </a>
    </li>
  );
}

export function NewsPage() {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [category, setCategory] = useState('');
  const [source, setSource] = useState<NewsSourceFilter>('all');
  const [since, setSince] = useState('');
  const [until, setUntil] = useState('');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [response, setResponse] = useState<NewsResponse | null>(null);
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [pageState, setPageState] = useState<PageState>(initialPageState);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const pendingRefresh = useRef(false);
  const requestGeneration = useRef(0);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();
    const generation = ++requestGeneration.current;
    const refresh = pendingRefresh.current;
    pendingRefresh.current = false;
    setLoading(true);
    setLoadingMore(false);
    setError('');
    setResponse(null);
    setArticles([]);
    setPageState(initialPageState);

    const query: NewsQuery = {
      q: debouncedSearch || undefined,
      category: category || undefined,
      source,
      since: since || undefined,
      until: until || undefined,
      limit: PAGE_SIZE,
      refresh,
    };

    getCyberNews(query, controller.signal)
      .then((result) => {
        setResponse(result);
        setArticles(result.articles);
        setPageState(nextPageState(result));
      })
      .catch((requestError: unknown) => {
        if (controller.signal.aborted) return;
        setError(requestError instanceof Error ? requestError.message : 'The public news feeds could not be loaded.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [debouncedSearch, category, source, since, until, reloadKey]);

  const categories = useMemo(() => {
    const values = response?.categories ?? [];
    return [...values].sort((a, b) => categoryName(a).localeCompare(categoryName(b)));
  }, [response?.categories]);

  const visibleArticles = useMemo(() => {
    const ordered = [...articles];
    ordered.sort((a, b) => {
      const aTime = a.published_at ? Date.parse(a.published_at) : 0;
      const bTime = b.published_at ? Date.parse(b.published_at) : 0;
      return sortOrder === 'newest' ? bTime - aTime : aTime - bTime;
    });
    return ordered;
  }, [articles, sortOrder]);

  const loadMore = async () => {
    if (!response?.has_more || loadingMore) return;
    const generation = requestGeneration.current;
    setLoadingMore(true);
    setError('');
    const query: NewsQuery = {
      q: debouncedSearch || undefined,
      category: category || undefined,
      source,
      since: since || undefined,
      until: until || undefined,
      limit: PAGE_SIZE,
      securityCursor: pageState.securityCursor,
      resilienceOffset: pageState.resilienceOffset,
      kevOffset: pageState.kevOffset,
      securityDone: pageState.securityDone,
      resilienceDone: pageState.resilienceDone,
    };
    try {
      const result = await getCyberNews(query);
      if (generation !== requestGeneration.current) return;
      setResponse(result);
      setArticles((current) => {
        const byId = new Map(current.map((article) => [article.id, article]));
        result.articles.forEach((article) => byId.set(article.id, article));
        return [...byId.values()];
      });
      setPageState(nextPageState(result));
    } catch (requestError) {
      if (generation === requestGeneration.current) {
        setError(requestError instanceof Error ? requestError.message : 'More news could not be loaded.');
      }
    } finally {
      if (generation === requestGeneration.current) setLoadingMore(false);
    }
  };

  const refresh = () => {
    pendingRefresh.current = true;
    setReloadKey((value) => value + 1);
  };

  const providers = response?.providers ?? [];
  const kev = response?.kev ?? [];
  const noNetwork = error.toLowerCase().includes('cannot reach') || error.toLowerCase().includes('network');

  return (
    <main className="min-h-[calc(100vh-5rem)] bg-[#070a0e] text-slate-100">
      <div className="pointer-events-none fixed inset-0 -z-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -left-48 top-16 h-96 w-96 rounded-full bg-cyan-500/[0.06] blur-3xl" />
        <div className="absolute -right-52 top-[28rem] h-[28rem] w-[28rem] rounded-full bg-emerald-500/[0.035] blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
        <header className="border-b border-white/10 pb-8">
          <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.24em] text-cyan-200">
            <Activity className="h-3.5 w-3.5" aria-hidden="true" />
            Public feed monitor
            <span className="ml-1 inline-flex items-center gap-1.5 rounded-full border border-emerald-300/20 bg-emerald-300/[0.06] px-2.5 py-1 tracking-[0.12em] text-emerald-200">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
              Source status below
            </span>
          </div>
          <div className="mt-5 flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <div>
              <p className="font-mono text-xs tracking-[0.18em] text-slate-500">DOOMSNIGHT // CYBER INTELLIGENCE</p>
              <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl lg:text-5xl">
                Cyber News Center
              </h1>
              <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-400 sm:text-base">
                Security reporting, vulnerability disclosures, incidents, and exploited CVEs from public feeds.
                Headlines link to their original publishers; this page does not use AI summaries.
              </p>
            </div>
            <button
              type="button"
              onClick={refresh}
              disabled={loading}
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-cyan-200/20 bg-cyan-200/[0.08] px-4 text-sm font-medium text-cyan-100 transition hover:border-cyan-200/40 hover:bg-cyan-200/[0.13] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              Refresh feeds
            </button>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
              {response?.last_updated_at
                ? `Last feed update: ${formatDate(response.last_updated_at)} UTC`
                : 'Feed update time appears when sources respond'}
            </span>
            <span>Refresh is manual; provider responses are cached server-side.</span>
          </div>
        </header>

        <section aria-label="Feed status" className="grid gap-3 border-b border-white/10 py-5 sm:grid-cols-3">
          {providers.map((provider) => (
            <div key={provider.id} className="rounded-xl border border-white/[0.08] bg-white/[0.025] px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-medium text-slate-200">{provider.label}</span>
                <span className={`text-[10px] font-semibold uppercase tracking-[0.14em] ${providerTone(provider.status)}`}>
                  {provider.status.replace(/_/g, ' ')}
                </span>
              </div>
              {provider.message && <p className="mt-1.5 text-xs leading-5 text-slate-500">{provider.message}</p>}
            </div>
          ))}
          {loading && providers.length === 0 && (
            <div role="status" className="sm:col-span-3 flex items-center gap-2 text-xs text-slate-500">
              <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
              Checking public sources…
            </div>
          )}
        </section>

        <section aria-label="News filters" className="py-5">
          <div className="grid gap-3 lg:grid-cols-[minmax(230px,1.5fr)_repeat(4,minmax(130px,1fr))_auto]">
            <label className="relative block">
              <span className="sr-only">Search news and vulnerabilities</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search public headlines and CVEs…"
                className="h-11 w-full rounded-xl border border-white/10 bg-white/[0.035] pl-10 pr-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-cyan-200/40"
              />
            </label>

            <label className="relative">
              <span className="sr-only">Filter by category</span>
              <select
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                className="h-11 w-full appearance-none rounded-xl border border-white/10 bg-[#0c1118] px-3 pr-9 text-sm text-slate-200 outline-none focus:border-cyan-200/40"
              >
                <option value="">All available categories</option>
                {categories.map((item) => <option key={item} value={item}>{categoryName(item)}</option>)}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
            </label>

            <label className="relative">
              <span className="sr-only">Filter by source</span>
              <select
                value={source}
                onChange={(event) => setSource(event.target.value as NewsSourceFilter)}
                className="h-11 w-full appearance-none rounded-xl border border-white/10 bg-[#0c1118] px-3 pr-9 text-sm text-slate-200 outline-none focus:border-cyan-200/40"
              >
                {(Object.keys(PROVIDER_LABELS) as NewsSourceFilter[]).map((item) => (
                  <option key={item} value={item}>{PROVIDER_LABELS[item]}</option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
            </label>

            <label className="relative">
              <span className="sr-only">Published on or after</span>
              <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
              <input
                type="date"
                value={since}
                max={until || undefined}
                onChange={(event) => setSince(event.target.value)}
                className="h-11 w-full rounded-xl border border-white/10 bg-[#0c1118] pl-10 pr-2 text-xs text-slate-300 outline-none focus:border-cyan-200/40"
                aria-label="Published on or after"
              />
            </label>

            <label className="relative">
              <span className="sr-only">Published on or before</span>
              <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
              <input
                type="date"
                value={until}
                min={since || undefined}
                onChange={(event) => setUntil(event.target.value)}
                className="h-11 w-full rounded-xl border border-white/10 bg-[#0c1118] pl-10 pr-2 text-xs text-slate-300 outline-none focus:border-cyan-200/40"
                aria-label="Published on or before"
              />
            </label>

            <label className="relative">
              <span className="sr-only">Sort news</span>
              <select
                value={sortOrder}
                onChange={(event) => setSortOrder(event.target.value as 'newest' | 'oldest')}
                className="h-11 w-full appearance-none rounded-xl border border-white/10 bg-[#0c1118] px-3 pr-9 text-sm text-slate-200 outline-none focus:border-cyan-200/40"
              >
                <option value="newest">Latest first</option>
                <option value="oldest">Oldest first</option>
              </select>
              <ArrowDownWideNarrow className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
            </label>
          </div>
          {debouncedSearch && (
            <p className="mt-3 text-xs text-slate-500">
              Searching SecurityTabs and the cached CISA vulnerability catalog. Resilience Intel does not document text search.
            </p>
          )}
        </section>

        <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_320px]">
          <section aria-labelledby="latest-news-heading" className="min-w-0">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-cyan-200/80">Verified public sources</p>
                <h2 id="latest-news-heading" className="mt-1 text-xl font-semibold text-white">
                  {category ? categoryName(category) : 'Latest Cyber News'}
                </h2>
              </div>
              <span className="text-xs text-slate-500">
                {response ? `${articles.length} loaded${response.total ? ` · ${response.total} reported by feeds` : ''}` : 'Awaiting feed data'}
              </span>
            </div>

            {error && (
              <div role="alert" className="mb-4 flex gap-3 rounded-xl border border-rose-300/20 bg-rose-300/[0.06] p-4 text-sm text-rose-100">
                <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-medium">{noNetwork ? 'News service could not be reached' : 'Some news could not be loaded'}</p>
                  <p className="mt-1 break-words text-xs leading-5 text-rose-100/70">{error}</p>
                </div>
              </div>
            )}

            {loading ? (
              <div role="status" className="space-y-3">
                {[0, 1, 2].map((item) => (
                  <div key={item} className="h-44 animate-pulse rounded-2xl border border-white/[0.06] bg-white/[0.025]" />
                ))}
                <span className="sr-only">Loading public news feeds</span>
              </div>
            ) : visibleArticles.length ? (
              <div className="space-y-3">
                {visibleArticles.map((article) => <NewsCard key={article.id} article={article} />)}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-6 py-12 text-center">
                {error ? (
                  <>
                    <CircleAlert className="mx-auto h-7 w-7 text-rose-200/70" aria-hidden="true" />
                    <h3 className="mt-3 text-base font-semibold text-white">News feed temporarily unavailable</h3>
                    <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-400">
                      No cached results are available. Refresh later; unavailable providers are not replaced with sample headlines.
                    </p>
                  </>
                ) : (
                  <>
                    <Newspaper className="mx-auto h-7 w-7 text-slate-500" aria-hidden="true" />
                    <h3 className="mt-3 text-base font-semibold text-white">No matching headlines</h3>
                    <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-400">
                      Try a different source, category, search term, or publication date range.
                    </p>
                  </>
                )}
              </div>
            )}

            {!loading && response?.has_more && (
              <button
                type="button"
                onClick={loadMore}
                disabled={loadingMore}
                className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] text-sm font-medium text-slate-200 transition hover:border-cyan-200/30 hover:bg-white/[0.07] disabled:cursor-wait disabled:opacity-60"
              >
                {loadingMore ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                {loadingMore ? 'Loading more from feeds…' : 'Load more'}
              </button>
            )}
          </section>

          <aside className="space-y-5">
            <section className="rounded-2xl border border-rose-300/15 bg-rose-300/[0.035] p-5">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-rose-200" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-white">Known Exploited Vulnerabilities</h2>
              </div>
              <p className="mt-2 text-xs leading-5 text-slate-400">
                Official CISA KEV catalog data. CISA listing does not imply endorsement.
              </p>
              {loading && kev.length === 0 ? (
                <div role="status" className="mt-4 flex items-center gap-2 text-xs text-slate-500">
                  <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  Checking catalog…
                </div>
              ) : kev.length ? (
                <ul className="mt-3">
                  {kev.slice(0, 8).map((item) => <VulnerabilityCard key={item.cve_id} item={item} />)}
                </ul>
              ) : (
                <p className="mt-4 rounded-lg bg-black/15 p-3 text-xs leading-5 text-slate-500">
                  Exploited vulnerability data is temporarily unavailable.
                </p>
              )}
              <a
                href="https://www.cisa.gov/known-exploited-vulnerabilities-catalog"
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-rose-100/80 hover:text-rose-100"
              >
                Open official catalog <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </section>

            <section className="rounded-2xl border border-white/10 bg-white/[0.025] p-5">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-cyan-200" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-white">Topics in current feeds</h2>
              </div>
              {response?.trending_topics.length ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  {response.trending_topics.map((topic) => (
                    <button
                      type="button"
                      key={topic}
                      onClick={() => {
                        if (categories.includes(topic)) setCategory(topic);
                        else setSearch(topic);
                      }}
                      className="rounded-full border border-white/10 bg-white/[0.035] px-2.5 py-1.5 text-xs text-slate-300 transition hover:border-cyan-200/25 hover:text-cyan-100"
                    >
                      {categoryName(topic)}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-xs leading-5 text-slate-500">Topics will appear when providers return real feed data.</p>
              )}
            </section>

            <section className="rounded-2xl border border-white/10 bg-white/[0.025] p-5">
              <div className="flex items-center gap-2">
                <Newspaper className="h-4 w-4 text-emerald-200" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-white">Sources & attribution</h2>
              </div>
              <ul className="mt-3 space-y-2 text-xs leading-5 text-slate-400">
                <li><span className="text-slate-200">SecurityTabs</span> — publisher headlines and links.</li>
                <li><span className="text-slate-200">Resilience Intel</span> — publisher attribution and permitted summaries.</li>
                <li><span className="text-slate-200">CISA KEV</span> — official exploited vulnerability catalog (CC0 1.0).</li>
              </ul>
              <p className="mt-3 border-t border-white/[0.07] pt-3 text-[11px] leading-5 text-slate-500">
                Articles remain the property of their respective publishers. DOOMSNIGHT is not the original reporter.
                SecurityTabs terms were not clearly available during integration, so no excerpts or images from that feed are shown.
              </p>
            </section>
          </aside>
        </div>

        <footer className="mt-10 border-t border-white/[0.08] pt-5 text-center text-[11px] leading-5 text-slate-600">
          News providers are public external services and may be delayed or temporarily unavailable. This dashboard does not claim real-time delivery.
        </footer>
      </div>
    </main>
  );
}
