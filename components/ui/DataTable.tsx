"use client";

import { useState, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search, X, ChevronUp, ChevronDown,
  ChevronLeft, ChevronRight,
  ChevronsLeft, ChevronsRight,
  ArrowUpDown, ArrowUp, ArrowDown,
} from "lucide-react";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface Column<T> {
  /** Unique key for the column */
  key: string;
  /** Header text */
  header: string;
  /** Optional custom render function */
  render?: (item: T, index: number) => React.ReactNode;
  /** Whether this column is sortable */
  sortable?: boolean;
  /** Custom sort function (defaults to string comparison on the value) */
  sortFn?: (a: T, b: T, dir: "asc" | "desc") => number;
  /** Column width (Tailwind class) */
  width?: string;
  /** Hide on mobile (small screens) */
  hideOnMobile?: boolean;
  /** Align content */
  align?: "left" | "center" | "right";
  /** Text class override */
  textClass?: string;
  /** Header class override */
  headerClass?: string;
}

export interface DataTableProps<T> {
  /** Array of data items */
  data: T[];
  /** Column definitions */
  columns: Column<T>[];
  /** Function to extract unique key from each item */
  keyExtractor: (item: T) => string;
  /** Enable search bar */
  searchable?: boolean;
  /** Search placeholder text */
  searchPlaceholder?: string;
  /** Keys to search against (defaults to all string columns) */
  searchKeys?: string[];
  /** Enable sorting */
  sortable?: boolean;
  /** Default sort column key */
  defaultSortKey?: string;
  /** Default sort direction */
  defaultSortDir?: "asc" | "desc";
  /** Enable pagination */
  paginated?: boolean;
  /** Number of items per page */
  pageSize?: number;
  /** Show loading skeleton */
  loading?: boolean;
  /** Number of skeleton rows to show */
  skeletonRows?: number;
  /** Empty state content */
  emptyState?: React.ReactNode;
  /** Click handler for rows */
  onRowClick?: (item: T) => void;
  /** Make header sticky */
  stickyHeader?: boolean;
  /** Compact padding mode */
  compact?: boolean;
  /** Class name override */
  className?: string;
  /** Row class function */
  rowClass?: (item: T) => string;
  /** Show row numbers */
  showRowNumbers?: boolean;
  /** Start row number offset */
  rowNumberOffset?: number;
  /** Right content in header (e.g. action buttons) */
  headerRight?: React.ReactNode;
}

// ─── Skeleton Row ────────────────────────────────────────────────────────────

function SkeletonRow({ columns, compact }: { columns: Column<any>[]; compact: boolean }) {
  return (
    <div
      className={`flex items-center gap-3 ${
        compact ? "px-3 py-2.5" : "px-4 py-3.5"
      } border-b border-white/[0.04] last:border-b-0`}
    >
      {columns.map((col) => (
        <div
          key={col.key}
          className={`${col.width || "flex-1"} ${col.hideOnMobile ? "hidden sm:block" : ""}`}
          style={{ textAlign: col.align || "left" }}
        >
          <div className="h-3.5 rounded-md bg-white/[0.05] animate-pulse" />
        </div>
      ))}
    </div>
  );
}

// ─── Pagination ──────────────────────────────────────────────────────────────

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  totalItems: number;
  pageSize: number;
}

function Pagination({
  currentPage,
  totalPages,
  onPageChange,
  totalItems,
  pageSize,
}: PaginationProps) {
  const startItem = (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalItems);

  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    const delta = 1;
    for (let i = 1; i <= totalPages; i++) {
      if (
        i === 1 ||
        i === totalPages ||
        (i >= currentPage - delta && i <= currentPage + delta)
      ) {
        pages.push(i);
      } else if (pages[pages.length - 1] !== "...") {
        pages.push("...");
      }
    }
    return pages;
  };

  if (totalPages <= 1) return null;

  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3 border-t border-white/[0.06]">
      <span className="text-[10px] text-slate-500 hidden sm:block">
        {startItem}–{endItem} of {totalItems}
      </span>

      <div className="flex items-center gap-1 mx-auto sm:mx-0 sm:ml-auto">
        {/* First */}
        <button
          type="button"
          disabled={currentPage === 1}
          onClick={() => onPageChange(1)}
          className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-500 disabled:opacity-20 hover:text-white hover:bg-white/[0.06] transition-all"
        >
          <ChevronsLeft className="w-3.5 h-3.5" />
        </button>

        {/* Prev */}
        <button
          type="button"
          disabled={currentPage === 1}
          onClick={() => onPageChange(currentPage - 1)}
          className="w-7 h-7 flex items-center justify-center rounded-lg border border-white/[0.06] text-slate-400 disabled:opacity-30 hover:text-white hover:bg-white/[0.06] transition-all"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>

        {/* Pages */}
        <div className="flex items-center gap-0.5">
          {getPageNumbers().map((p, i) =>
            typeof p === "string" ? (
              <span
                key={`e-${i}`}
                className="w-6 text-center text-[9px] text-slate-600 font-bold tracking-widest"
              >
                •••
              </span>
            ) : (
              <motion.button
                key={p}
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={() => onPageChange(p)}
                className={`relative min-w-[28px] h-7 flex items-center justify-center rounded-lg text-xs font-semibold transition-all ${
                  p === currentPage
                    ? "text-white"
                    : "text-slate-400 hover:text-white hover:bg-white/[0.06]"
                }`}
              >
                {p === currentPage && (
                  <motion.div
                    layoutId="data-table-pagination"
                    transition={{
                      type: "spring",
                      stiffness: 380,
                      damping: 30,
                    }}
                    className="absolute inset-0 rounded-lg bg-teal-600 shadow-lg shadow-teal-600/25"
                  />
                )}
                <span className="relative z-10">{p}</span>
              </motion.button>
            )
          )}
        </div>

        {/* Next */}
        <button
          type="button"
          disabled={currentPage === totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          className="w-7 h-7 flex items-center justify-center rounded-lg border border-white/[0.06] text-slate-400 disabled:opacity-30 hover:text-white hover:bg-white/[0.06] transition-all"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>

        {/* Last */}
        <button
          type="button"
          disabled={currentPage === totalPages}
          onClick={() => onPageChange(totalPages)}
          className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-500 disabled:opacity-20 hover:text-white hover:bg-white/[0.06] transition-all"
        >
          <ChevronsRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

// ─── Sort Icon ───────────────────────────────────────────────────────────────

function SortIcon({
  active,
  direction,
}: {
  active: boolean;
  direction: "asc" | "desc" | null;
}) {
  if (!active) {
    return <ArrowUpDown className="w-3 h-3 text-slate-600 group-hover:text-slate-400 transition-colors" />;
  }
  return direction === "asc" ? (
    <ArrowUp className="w-3 h-3 text-teal-400" />
  ) : (
    <ArrowDown className="w-3 h-3 text-teal-400" />
  );
}

// ─── DataTable ───────────────────────────────────────────────────────────────

export function DataTable<T>({
  data,
  columns,
  keyExtractor,
  searchable = false,
  searchPlaceholder = "Search...",
  searchKeys,
  sortable = true,
  defaultSortKey,
  defaultSortDir = "desc",
  paginated = false,
  pageSize = 10,
  loading = false,
  skeletonRows = 5,
  emptyState,
  onRowClick,
  stickyHeader = true,
  compact = false,
  className = "",
  rowClass,
  showRowNumbers = false,
  rowNumberOffset = 0,
  headerRight,
}: DataTableProps<T>) {
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<string | null>(defaultSortKey || null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">(defaultSortDir);
  const [page, setPage] = useState(1);

  // ── Derive search keys from string columns if not provided ────────────
  const derivedSearchKeys = useMemo(() => {
    if (searchKeys) return searchKeys;
    return columns
      .filter((col) => !col.hideOnMobile)
      .map((col) => col.key);
  }, [columns, searchKeys]);

  // ── Filtering ────────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    if (!search.trim()) return data;
    const q = search.toLowerCase();
    return data.filter((item) =>
      derivedSearchKeys.some((key) => {
        const val = (item as Record<string, any>)[key];
        return val != null && String(val).toLowerCase().includes(q);
      })
    );
  }, [data, search, derivedSearchKeys]);

  // ── Sorting ──────────────────────────────────────────────────────────
  const sorted = useMemo(() => {
    if (!sortKey) return filtered;
    const col = columns.find((c) => c.key === sortKey);
    return [...filtered].sort((a, b) => {
      if (col?.sortFn) return col.sortFn(a, b, sortDir);
      const aVal = (a as Record<string, any>)[sortKey];
      const bVal = (b as Record<string, any>)[sortKey];
      if (aVal == null) return 1;
      if (bVal == null) return -1;
      const cmp = String(aVal).localeCompare(String(bVal), undefined, {
        numeric: true,
      });
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [filtered, sortKey, sortDir, columns]);

  // ── Pagination ───────────────────────────────────────────────────────
  const totalPages = paginated
    ? Math.max(1, Math.ceil(sorted.length / pageSize))
    : 1;
  const paged = paginated
    ? sorted.slice((page - 1) * pageSize, page * pageSize)
    : sorted;

  // Reset page when search changes
  const handleSearch = useCallback((value: string) => {
    setSearch(value);
    setPage(1);
  }, []);

  // ── Sort toggle ──────────────────────────────────────────────────────
  const handleSort = useCallback(
    (key: string) => {
      if (!sortable) return;
      if (sortKey === key) {
        setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
      } else {
        setSortKey(key);
        setSortDir(defaultSortDir);
      }
    },
    [sortable, sortKey, defaultSortDir]
  );

  // ── Render ───────────────────────────────────────────────────────────
  const rowPadding = compact ? "px-3 py-2.5" : "px-4 py-3.5";
  const headerPadding = compact ? "px-3 py-2.5" : "px-4 py-3";

  return (
    <div
      className={`rounded-2xl border border-white/[0.08] bg-white/[0.02] backdrop-blur-xl overflow-hidden ${
        stickyHeader ? "relative" : ""
      } ${className}`}
    >
      {/* ── Search / Header Bar ──────────────────────────────────────── */}
      {(searchable || headerRight) && (
        <div className="flex items-center gap-3 px-4 py-3 border-b border-white/[0.06]">
          {searchable && (
            <div className="flex-1 flex items-center gap-2 rounded-xl border border-white/[0.06] bg-white/[0.03] px-3 py-1.5 group focus-within:border-teal-500/40 focus-within:bg-white/[0.05] transition-all">
              <Search className="w-3.5 h-3.5 text-slate-500 group-focus-within:text-teal-400 transition-colors shrink-0" />
              <input
                type="text"
                value={search}
                onChange={(e) => handleSearch(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full bg-transparent text-xs text-white placeholder:text-slate-500 outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => handleSearch("")}
                  className="text-slate-500 hover:text-white transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
          {headerRight && <div className="shrink-0">{headerRight}</div>}
        </div>
      )}

      {/* ── Result count ─────────────────────────────────────────────── */}
      {search && (
        <div className="px-4 py-2 border-b border-white/[0.04]">
          <p className="text-[10px] text-slate-500">
            {filtered.length} result{filtered.length !== 1 ? "s" : ""} found
          </p>
        </div>
      )}

      {/* ── Table Container ──────────────────────────────────────────── */}
      <div className="overflow-x-auto">
        <div className="min-w-[600px]">
          {/* ── Header ────────────────────────────────────────────────── */}
          <div
            className={`flex items-center gap-3 ${headerPadding} border-b border-white/[0.06] bg-white/[0.02] ${
              stickyHeader ? "sticky top-0 z-10" : ""
            }`}
          >
            {showRowNumbers && (
              <div className="w-8 shrink-0 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                #
              </div>
            )}
            {columns.map((col) => (
              <div
                key={col.key}
                className={`${col.width || "flex-1"} ${
                  col.hideOnMobile ? "hidden sm:block" : ""
                } ${col.align === "right" ? "text-right" : col.align === "center" ? "text-center" : "text-left"}`}
              >
                <button
                  type="button"
                  disabled={!sortable || !col.sortable}
                  onClick={() => col.sortable !== false && handleSort(col.key)}
                  className={`group inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider transition-colors ${
                    sortKey === col.key
                      ? "text-teal-400"
                      : "text-slate-500 hover:text-slate-300"
                  } ${col.headerClass || ""}`}
                >
                  {col.header}
                  {sortable && col.sortable !== false && (
                    <SortIcon
                      active={sortKey === col.key}
                      direction={sortKey === col.key ? sortDir : null}
                    />
                  )}
                </button>
              </div>
            ))}
          </div>

          {/* ── Body ───────────────────────────────────────────────────── */}
          {loading ? (
            <div>
              {Array.from({ length: skeletonRows }).map((_, i) => (
                <SkeletonRow key={i} columns={columns} compact={compact} />
              ))}
            </div>
          ) : paged.length === 0 ? (
            <div className="py-16">
              {emptyState || (
                <div className="flex flex-col items-center justify-center text-center">
                  <div className="w-12 h-12 rounded-full bg-slate-800/60 border border-slate-700/50 flex items-center justify-center mb-3">
                    <Search className="w-5 h-5 text-slate-500" />
                  </div>
                  <p className="text-sm font-semibold text-slate-400">
                    No data found
                  </p>
                  <p className="text-[11px] text-slate-600 mt-1 max-w-xs">
                    {search
                      ? "Try adjusting your search or filters."
                      : "There's nothing to display yet."}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <AnimatePresence mode="popLayout">
              {paged.map((item, idx) => {
                const key = keyExtractor(item);
                const globalIdx = (page - 1) * pageSize + idx + rowNumberOffset;

                return (
                  <motion.div
                    key={key}
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8, scale: 0.98 }}
                    transition={{
                      type: "spring",
                      stiffness: 300,
                      damping: 25,
                      delay: idx * 0.02,
                    }}
                    onClick={() => onRowClick?.(item)}
                    className={`flex items-center gap-3 ${rowPadding} border-b border-white/[0.04] last:border-b-0 transition-all duration-200 ${
                      onRowClick
                        ? "cursor-pointer hover:bg-teal-500/[0.03] hover:border-teal-500/20"
                        : "hover:bg-white/[0.02]"
                    } ${rowClass?.(item) || ""}`}
                  >
                    {showRowNumbers && (
                      <div className="w-8 shrink-0 text-[10px] font-mono text-slate-600">
                        {globalIdx}
                      </div>
                    )}
                    {columns.map((col) => {
                      const rawValue = (item as Record<string, any>)[col.key];
                      return (
                        <div
                          key={col.key}
                          className={`${col.width || "flex-1"} ${
                            col.hideOnMobile ? "hidden sm:block" : ""
                          } ${
                            col.align === "right"
                              ? "text-right"
                              : col.align === "center"
                              ? "text-center"
                              : "text-left"
                          } ${col.textClass || "text-xs text-slate-200"}`}
                        >
                          {col.render
                            ? col.render(item, globalIdx)
                            : rawValue != null
                            ? String(rawValue)
                            : (
                                <span className="text-slate-600 italic">
                                  —
                                </span>
                              )}
                        </div>
                      );
                    })}
                  </motion.div>
                );
              })}
            </AnimatePresence>
          )}
        </div>
      </div>

      {/* ── Pagination ─────────────────────────────────────────────────── */}
      {paginated && !loading && sorted.length > 0 && (
        <Pagination
          currentPage={page}
          totalPages={totalPages}
          onPageChange={setPage}
          totalItems={sorted.length}
          pageSize={pageSize}
        />
      )}
    </div>
  );
}

// ─── Simple Table Components (for custom layouts) ────────────────────────────

export function Table({
  children,
  className = "",
  stickyHeader = false,
}: {
  children: React.ReactNode;
  className?: string;
  stickyHeader?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border border-white/[0.08] bg-white/[0.02] backdrop-blur-xl overflow-hidden ${
        stickyHeader ? "relative" : ""
      } ${className}`}
    >
      <div className="overflow-x-auto">
        <div className="min-w-[600px]">{children}</div>
      </div>
    </div>
  );
}

export function THead({
  children,
  className = "",
  sticky = true,
}: {
  children: React.ReactNode;
  className?: string;
  sticky?: boolean;
}) {
  return (
    <div
      className={`flex items-center gap-3 px-4 py-3 border-b border-white/[0.06] bg-white/[0.02] ${
        sticky ? "sticky top-0 z-10" : ""
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function TBody({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={className}>{children}</div>;
}

export function TRow({
  children,
  onClick,
  className = "",
  compact = false,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div
      onClick={onClick}
      className={`flex items-center gap-3 ${
        compact ? "px-3 py-2.5" : "px-4 py-3.5"
      } border-b border-white/[0.04] last:border-b-0 transition-all duration-200 ${
        onClick
          ? "cursor-pointer hover:bg-teal-500/[0.03] hover:border-teal-500/20"
          : "hover:bg-white/[0.02]"
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function TCell({
  children,
  width,
  hideOnMobile = false,
  align = "left",
  className = "",
}: {
  children: React.ReactNode;
  width?: string;
  hideOnMobile?: boolean;
  align?: "left" | "center" | "right";
  className?: string;
}) {
  return (
    <div
      className={`${width || "flex-1"} ${
        hideOnMobile ? "hidden sm:block" : ""
      } ${
        align === "right"
          ? "text-right"
          : align === "center"
          ? "text-center"
          : "text-left"
      } text-xs text-slate-200 ${className}`}
    >
      {children}
    </div>
  );
}

export function THeadCell({
  children,
  width,
  hideOnMobile = false,
  align = "left",
  sortable = false,
  active = false,
  direction = null,
  onClick,
  className = "",
}: {
  children: React.ReactNode;
  width?: string;
  hideOnMobile?: boolean;
  align?: "left" | "center" | "right";
  sortable?: boolean;
  active?: boolean;
  direction?: "asc" | "desc" | null;
  onClick?: () => void;
  className?: string;
}) {
  return (
    <div
      className={`${width || "flex-1"} ${
        hideOnMobile ? "hidden sm:block" : ""
      } ${
        align === "right"
          ? "text-right"
          : align === "center"
          ? "text-center"
          : "text-left"
      } ${className}`}
    >
      <button
        type="button"
        disabled={!sortable}
        onClick={onClick}
        className={`group inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider transition-colors ${
          active ? "text-teal-400" : "text-slate-500 hover:text-slate-300"
        }`}
      >
        {children}
        {sortable && (
          <SortIcon active={active} direction={direction} />
        )}
      </button>
    </div>
  );
}
