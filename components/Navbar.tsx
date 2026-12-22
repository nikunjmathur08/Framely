import React, { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Link, useNavigate, useLocation } from "react-router-dom";
import {
  Search,
  Menu,
  X,
  Film,
  Tv,
  Home as HomeIcon,
  Flame,
  Radio,
  Shell,
  Bookmark,
} from "lucide-react";
import { getImageUrl } from "../services/tmdb";
import axios from "axios";

interface Suggestion {
  id: number;
  title?: string;
  name?: string;
  media_type: "movie" | "tv";
  poster_path?: string | null;
  backdrop_path?: string | null;
  release_date?: string;
  first_air_date?: string;
  vote_average?: number;
}

const NAV_LINKS = [
  { label: "Home", to: "/", Icon: HomeIcon },
  { label: "Shows", to: "/tv-shows", Icon: Tv },
  { label: "Movies", to: "/movies", Icon: Film },
  { label: "New & Popular", to: "/new-popular", Icon: Flame },
  { label: "Live TV", to: "/live-tv", Icon: Radio },
  { label: "Anime", to: "/anime", Icon: Shell },
  { label: "My List", to: "/my-list", Icon: Bookmark },
];

const Navbar: React.FC = () => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const mobileSearchInputRef = useRef<HTMLInputElement>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navigate = useNavigate();
  const location = useLocation();

  // Scroll detection
  useEffect(() => {
    // Only blur the navbar once the user scrolls past the hero section (~80vh)
    const handleScroll = () => setIsScrolled(window.scrollY > (window.innerHeight * 0.8));
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Auto-focus input when search opens
  useEffect(() => {
    if (showSearch && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [showSearch]);

  // Lock body scroll and close mobile overlays on Escape; auto-focus mobile search input
  useEffect(() => {
    if (!isMobileSearchOpen && !isMobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusTimer = isMobileSearchOpen
      ? setTimeout(() => mobileSearchInputRef.current?.focus(), 40)
      : null;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsMobileSearchOpen(false);
        setIsMobileMenuOpen(false);
        setShowSuggestions(false);
      }
    };
    document.addEventListener("keydown", handleEsc);
    return () => {
      if (focusTimer) clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", handleEsc);
    };
  }, [isMobileSearchOpen, isMobileMenuOpen]);

  // Click-outside handler to close suggestions
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setShowSuggestions(false);
        if (!searchInput) setShowSearch(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [searchInput]);

  // Debounced typeahead fetch
  const fetchSuggestions = useCallback(async (query: string) => {
    if (query.trim().length < 2) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    setSuggestionsLoading(true);
    try {
      const backendUrl =
        import.meta.env.VITE_BACKEND_URL ||
        (import.meta.env.PROD ? "" : "http://localhost:3001");

      let results: Suggestion[] = [];
      try {
        const res = await axios.get(
          `${backendUrl}/api/tmdb/search/multi?query=${encodeURIComponent(query)}&include_adult=false&page=1`
        );
        results = (res.data.results || []).filter(
          (r: any) => r.media_type === "movie" || r.media_type === "tv"
        );
      } catch {
        const TMDB_API_KEY = import.meta.env.VITE_TMDB_API_KEY;
        if (TMDB_API_KEY) {
          const res = await axios.get(
            `https://api.themoviedb.org/3/search/multi?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(query)}&include_adult=false&page=1`
          );
          results = (res.data.results || []).filter(
            (r: any) => r.media_type === "movie" || r.media_type === "tv"
          );
        }
      }

      setSuggestions(results.slice(0, 6));
      setShowSuggestions(results.length > 0);
      setActiveSuggestion(-1);
    } catch {
      setSuggestions([]);
      setShowSuggestions(false);
    } finally {
      setSuggestionsLoading(false);
    }
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setSearchInput(value);
    setActiveSuggestion(-1);

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchSuggestions(value), 300);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const highlighted = activeSuggestion >= 0 ? suggestions[activeSuggestion] : null;
    if (highlighted) {
      handleSuggestionSelect(highlighted);
    } else if (searchInput.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchInput.trim())}`);
      setShowSearch(false);
      setIsMobileSearchOpen(false);
      setShowSuggestions(false);
      setSearchInput("");
      setIsMobileMenuOpen(false);
    }
  };

  const handleSuggestionSelect = (suggestion: Suggestion) => {
    setShowSuggestions(false);
    setShowSearch(false);
    setIsMobileSearchOpen(false);
    setSearchInput("");
    setSuggestions([]);
    navigate(`/watch/${suggestion.media_type}/${suggestion.id}`);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showSuggestions || suggestions.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveSuggestion((prev) => Math.min(prev + 1, suggestions.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveSuggestion((prev) => Math.max(prev - 1, -1));
    } else if (e.key === "Escape") {
      setShowSuggestions(false);
      setActiveSuggestion(-1);
    }
  };

  const getDisplayTitle = (s: Suggestion) => s.title || s.name || "Unknown";

  const getReleaseYear = (s: Suggestion) => {
    const date = s.release_date || s.first_air_date;
    return date ? new Date(date).getFullYear() : null;
  };

  const isActive = (to: string) =>
    to === "/" ? location.pathname === "/" : location.pathname.startsWith(to);

  return (
    <header
      className={`fixed top-0 z-50 w-full transition-all duration-500 ${
        isScrolled
          ? "bg-[#0a0a0a]/60 backdrop-blur-md border-b border-white/5"
          : "bg-transparent"
      }`}
    >
      <div className="flex items-center justify-between px-4 py-1 md:py-0 md:px-14">
        <div className="flex items-center space-x-6 md:space-x-8">
          <Link to="/" className="flex-shrink-0" aria-label="Framely Home">
            <img
                src="/framely_logo.png"
                alt="Framely"
                className="h-16 md:h-20 object-contain cursor-pointer"
              />
        </Link>

          <nav className="hidden md:block" aria-label="Main navigation">
            <ul className="flex items-center gap-1 text-[15px] font-regular">
              {NAV_LINKS.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className={`px-4 py-2 rounded-full text-sm transition-all duration-150 ${
                      isActive(link.to)
                        ? "bg-neutral-200 text-black font-bold shadow-[0_0_15px_rgba(229,229,229,0.15)]"
                        : "text-gray-300 font-medium hover:text-white hover:bg-white/10"
                    }`}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="flex items-center gap-1 sm:gap-2 md:gap-4 text-white">
          {/* Mobile search trigger (opens Spotlight-style floating overlay above navbar) */}
          <button
            type="button"
            className="md:hidden p-2 rounded-full text-white hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
            onClick={() => {
              setIsMobileMenuOpen(false);
              setIsMobileSearchOpen(true);
            }}
            aria-label="Open search"
          >
            <Search className="w-6 h-6" />
          </button>

          {/* Desktop inline search with typeahead */}
          <div
            ref={searchContainerRef}
            className="relative hidden md:block"
          >
            <div
              className={`flex items-center gap-1 transition-all duration-300 ${
                showSearch ? "bg-[#0a0a0a]/90 border border-white/15 rounded-full px-3 py-1.5 backdrop-blur-xl" : ""
              } p-1 transition-[background-color,border-color] duration-300`}
            >
              <form
                onSubmit={handleSearchSubmit}
                className={`flex items-center transition-[width] duration-300 ${
                  showSearch ? "w-36 sm:w-52 md:w-64" : "w-5 sm:w-6"
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (!showSearch) setShowSearch(true);
                  }}
                  className="focus:outline-none flex-shrink-0"
                  aria-label="Open search"
                >
                  <Search className="w-[18px] h-[18px] cursor-pointer" />
                </button>
                <input
                  ref={searchInputRef}
                  type="text"
                  id="navbar-search-input"
                  className={`bg-transparent text-white text-sm border-none focus:ring-0 outline-none ml-2 w-full placeholder-gray-400 ${
                    showSearch ? "block" : "hidden"
                  }`}
                  placeholder="Titles, people, genres"
                  value={searchInput}
                  onChange={handleInputChange}
                  onKeyDown={handleKeyDown}
                  onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
                  onBlur={() => {
                    setTimeout(() => {
                      if (!searchInput) setShowSearch(false);
                    }, 150);
                  }}
                  autoComplete="off"
                  aria-autocomplete="list"
                  aria-controls="search-suggestions"
                  aria-expanded={showSuggestions}
                />
              </form>
            </div>

            {/* Suggestions Dropdown */}
            {showSearch && showSuggestions && (
              <div
                id="search-suggestions"
                role="listbox"
                className="absolute top-full right-0 mt-2 w-80 sm:w-96 bg-[#141414]/95 backdrop-blur-xl border border-white/10 rounded-2xl shadow-2xl overflow-hidden z-[200]"
              >
                {suggestionsLoading ? (
                  <div className="flex items-center gap-3 px-4 py-3">
                    <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                    <span className="text-gray-400 text-sm">Searching…</span>
                  </div>
                ) : (
                  <ul>
                    {suggestions.map((suggestion, idx) => {
                      const title = getDisplayTitle(suggestion);
                      const year = getReleaseYear(suggestion);
                      const isActiveItem = idx === activeSuggestion;
                      const posterSrc = suggestion.poster_path || suggestion.backdrop_path;

                      return (
                        <li
                          key={suggestion.id}
                          role="option"
                          aria-selected={isActiveItem}
                          className={`flex items-center gap-3 px-3 py-2.5 cursor-pointer transition-colors group ${
                            isActiveItem
                              ? "bg-white/15"
                              : "hover:bg-white/10"
                          }`}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleSuggestionSelect(suggestion);
                          }}
                          onMouseEnter={() => setActiveSuggestion(idx)}
                        >
                          {/* Poster thumbnail */}
                          <div className="flex-shrink-0 w-10 h-14 rounded-xl overflow-hidden bg-white/5">
                            {posterSrc ? (
                              <img
                                src={getImageUrl(
                                  posterSrc,
                                  suggestion.poster_path ? "w92" : "w300"
                                )}
                                alt={title}
                                loading="lazy"
                                decoding="async"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center">
                                {suggestion.media_type === "tv" ? (
                                  <Tv className="w-4 h-4 text-gray-500" />
                                ) : (
                                  <Film className="w-4 h-4 text-gray-500" />
                                )}
                              </div>
                            )}
                          </div>

                          {/* Info */}
                          <div className="flex-1 min-w-0">
                            <p className="text-white text-sm font-medium line-clamp-1 group-hover:text-white transition-colors">
                              {title}
                            </p>
                            <div className="flex items-center gap-2 mt-0.5">
                              {year && (
                                <span className="text-gray-400 text-xs">{year}</span>
                              )}
                              <span
                                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full uppercase tracking-wide ${
                                  suggestion.media_type === "tv"
                                    ? "bg-blue-900/60 text-blue-300"
                                    : "bg-red-900/60 text-red-300"
                                }`}
                              >
                                {suggestion.media_type === "tv" ? "Series" : "Movie"}
                              </span>
                              {suggestion.vote_average && suggestion.vote_average > 0 && (
                                <span className="text-green-500 text-xs font-semibold">
                                  {(suggestion.vote_average * 10).toFixed(0)}%
                                </span>
                              )}
                            </div>
                          </div>
                        </li>
                      );
                    })}

                    {/* "See all results" footer */}
                    <li
                      className="flex items-center justify-center gap-2 px-4 py-2.5 border-t border-white/10 cursor-pointer hover:bg-white/5 transition-colors"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        if (searchInput.trim()) {
                          navigate(`/search?q=${encodeURIComponent(searchInput.trim())}`);
                          setShowSearch(false);
                          setShowSuggestions(false);
                          setSearchInput("");
                        }
                      }}
                    >
                      <Search className="w-3.5 h-3.5 text-gray-400" />
                      <span className="text-gray-400 text-xs">
                        See all results for <span className="text-white font-medium">"{searchInput}"</span>
                      </span>
                    </li>
                  </ul>
                )}
              </div>
            )}
          </div>

          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-blue-600 cursor-pointer overflow-hidden hidden sm:block ring-1 ring-white/10">
            <img
              src="https://picsum.photos/200"
              alt="Avatar"
              className="w-full h-full object-cover"
            />
          </div>

          {/* Mobile Menu Toggle */}
          <button
            className="md:hidden p-2 rounded-full text-white hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
            onClick={() => {
              setIsMobileSearchOpen(false);
              setIsMobileMenuOpen(!isMobileMenuOpen);
            }}
            aria-label={isMobileMenuOpen ? "Close menu" : "Open menu"}
          >
            {isMobileMenuOpen ? (
              <X className="w-6 h-6" />
            ) : (
              <Menu className="w-6 h-6" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Floating Navigation Overlay (matches Spotlight-style search overlay) */}
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {isMobileMenuOpen && (
              <motion.div
                key="mobile-menu-overlay"
                role="dialog"
                aria-modal="true"
                aria-label="Navigation menu"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                onClick={() => setIsMobileMenuOpen(false)}
                className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-sm flex flex-col items-center pt-5 px-4 gap-3 md:hidden"
              >
                {/* Floating Header Pill */}
                <motion.div
                  onClick={(e) => e.stopPropagation()}
                  initial={{ opacity: 0, y: -12, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.97 }}
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="w-full max-w-md bg-[#0a0a0a]/95 backdrop-blur-xl border border-white/15 rounded-full px-5 py-2.5 shadow-[0_20px_60px_rgba(0,0,0,0.8)] flex items-center justify-between"
                >
                  <div className="flex items-center gap-2.5">
                    <img
                      src="/framely_logo.png"
                      alt="Framely"
                      className="h-9 object-contain"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsMobileMenuOpen(false)}
                    aria-label="Close menu"
                    className="p-1.5 rounded-full text-gray-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </motion.div>

                {/* Separate Floating Links Card */}
                <motion.nav
                  aria-label="Mobile navigation"
                  onClick={(e) => e.stopPropagation()}
                  initial={{ opacity: 0, y: -8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.98 }}
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="w-full max-w-md bg-[#0a0a0a]/95 backdrop-blur-xl border border-white/15 p-1 rounded-3xl flex flex-col gap-1 max-h-[70vh] overflow-y-auto scrollbar-hide"
                >
                  {NAV_LINKS.map(({ label, to, Icon }) => {
                    const active = isActive(to);
                    return (
                      <Link
                        key={to}
                        to={to}
                        onClick={() => setIsMobileMenuOpen(false)}
                        className={`flex items-center gap-3 px-4 py-3 rounded-full text-base transition-colors ${
                          active
                            ? "bg-neutral-200 text-black font-bold shadow-[0_0_15px_rgba(229,229,229,0.15)]"
                            : "text-gray-200 font-medium hover:text-white hover:bg-white/10 active:bg-white/15"
                        }`}
                      >
                        <Icon className="w-5 h-5 flex-shrink-0" />
                        <span className="flex-1">{label}</span>
                      </Link>
                    );
                  })}
                </motion.nav>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* Mobile Spotlight-style Floating Search Overlay (portaled above navbar) */}
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {isMobileSearchOpen && (
              <motion.div
                key="mobile-search-overlay"
                role="dialog"
                aria-modal="true"
                aria-label="Search"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                onClick={() => {
                  setIsMobileSearchOpen(false);
                  setShowSuggestions(false);
                }}
                className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-sm flex flex-col items-center pt-5 px-4 gap-3 md:hidden"
              >
                {/* Floating Search Pill */}
                <motion.form
                  onSubmit={handleSearchSubmit}
                  onClick={(e) => e.stopPropagation()}
                  initial={{ opacity: 0, y: -12, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.97 }}
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="w-full max-w-md bg-[#0a0a0a]/95 backdrop-blur-xl border border-white/15 rounded-full px-5 py-3.5 shadow-[0_20px_60px_rgba(0,0,0,0.8)] flex items-center gap-3"
                >
                  <Search className="w-5 h-5 text-gray-400 flex-shrink-0" />
                  <input
                    ref={mobileSearchInputRef}
                    type="text"
                    className="bg-transparent text-white text-base outline-none flex-1 min-w-0 placeholder:text-gray-500"
                    placeholder="Search titles, shows, movies"
                    value={searchInput}
                    onChange={handleInputChange}
                    onKeyDown={handleKeyDown}
                    autoComplete="off"
                    aria-autocomplete="list"
                  />
                  {searchInput ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchInput("");
                        setSuggestions([]);
                        setShowSuggestions(false);
                        setActiveSuggestion(-1);
                        mobileSearchInputRef.current?.focus();
                      }}
                      aria-label="Clear search"
                      className="text-gray-400 hover:text-white p-0.5 transition-colors cursor-pointer flex-shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setIsMobileSearchOpen(false);
                        setShowSuggestions(false);
                      }}
                      aria-label="Close search"
                      className="text-gray-400 hover:text-white p-0.5 transition-colors cursor-pointer flex-shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </motion.form>

                {/* Separate Floating Results Panel */}
                {(suggestionsLoading ||
                  suggestions.length > 0 ||
                  searchInput.trim().length >= 2) && (
                  <motion.div
                    onClick={(e) => e.stopPropagation()}
                    initial={{ opacity: 0, y: -8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -8, scale: 0.98 }}
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="w-full max-w-md bg-[#0a0a0a]/95 backdrop-blur-xl border border-white/15 rounded-3xl shadow-[0_24px_70px_rgba(0,0,0,0.85)] overflow-hidden max-h-[65vh] overflow-y-auto scrollbar-hide"
                  >
                    {suggestionsLoading ? (
                      <div className="flex items-center gap-3 px-4 py-4">
                        <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                        <span className="text-gray-400 text-sm">Searching…</span>
                      </div>
                    ) : suggestions.length > 0 ? (
                      <ul>
                        {suggestions.map((suggestion) => {
                          const title = getDisplayTitle(suggestion);
                          const year = getReleaseYear(suggestion);
                          const posterSrc = suggestion.poster_path || suggestion.backdrop_path;

                          return (
                            <li
                              key={suggestion.id}
                              onClick={() => handleSuggestionSelect(suggestion)}
                              className="flex items-center gap-3 px-4 py-2.5 cursor-pointer hover:bg-white/10 active:bg-white/15 transition-colors"
                            >
                              <div className="flex-shrink-0 w-10 h-14 rounded-xl overflow-hidden bg-white/5 border border-white/10">
                                {posterSrc ? (
                                  <img
                                    src={getImageUrl(
                                      posterSrc,
                                      suggestion.poster_path ? "w92" : "w300"
                                    )}
                                    alt={title}
                                    loading="lazy"
                                    decoding="async"
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center">
                                    {suggestion.media_type === "tv" ? (
                                      <Tv className="w-4 h-4 text-gray-500" />
                                    ) : (
                                      <Film className="w-4 h-4 text-gray-500" />
                                    )}
                                  </div>
                                )}
                              </div>

                              <div className="flex-1 min-w-0">
                                <p className="text-white text-sm font-semibold line-clamp-1">
                                  {title}
                                </p>
                                <div className="flex items-center gap-2 mt-0.5">
                                  {year && (
                                    <span className="text-gray-400 text-xs">{year}</span>
                                  )}
                                  <span
                                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wide ${
                                      suggestion.media_type === "tv"
                                        ? "bg-blue-900/60 text-blue-300"
                                        : "bg-red-900/60 text-red-300"
                                    }`}
                                  >
                                    {suggestion.media_type === "tv" ? "Series" : "Movie"}
                                  </span>
                                  {suggestion.vote_average && suggestion.vote_average > 0 && (
                                    <span className="text-green-500 text-xs font-semibold">
                                      {(suggestion.vote_average * 10).toFixed(0)}%
                                    </span>
                                  )}
                                </div>
                              </div>
                            </li>
                          );
                        })}

                        <li
                          onClick={() => {
                            if (searchInput.trim()) {
                              navigate(`/search?q=${encodeURIComponent(searchInput.trim())}`);
                              setIsMobileSearchOpen(false);
                              setShowSuggestions(false);
                              setSearchInput("");
                            }
                          }}
                          className="flex items-center justify-center gap-2 px-4 py-3 border-t border-white/10 cursor-pointer hover:bg-white/5 transition-colors"
                        >
                          <Search className="w-3.5 h-3.5 text-gray-400" />
                          <span className="text-gray-400 text-xs">
                            See all results for{" "}
                            <span className="text-white font-semibold">"{searchInput}"</span>
                          </span>
                        </li>
                      </ul>
                    ) : (
                      <div className="px-4 py-5 text-center text-sm text-gray-400">
                        No matches for{" "}
                        <span className="text-white font-medium">"{searchInput}"</span>
                      </div>
                    )}
                  </motion.div>
                )}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </header>
  );
};

export default Navbar;
