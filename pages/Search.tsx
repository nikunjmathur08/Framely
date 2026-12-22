import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import http from 'axios';
import Navbar from '../components/Navbar';
import { Movie } from '../types';
import MovieCard from '../components/MovieCard';
import Skeleton from '../components/Skeleton';
import { useSeo } from '../hooks/useSeo';
import { logger } from '../utils/logger';

const filterPlayableResults = (items: unknown): Movie[] => {
  if (!Array.isArray(items)) return [];
  return items.filter(
    (item: any) =>
      item && (item.media_type === 'movie' || item.media_type === 'tv')
  );
};

const Search: React.FC = () => {
  const [searchParams] = useSearchParams();
  const query = (searchParams.get('q') || '').trim();
  const [results, setResults] = useState<Movie[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  // SEO for Search page
  useSeo({
    title: query ? `Search: ${query}` : 'Search',
    description: query
      ? `Search results for "${query}" on Framely. Find movies and TV shows matching your search.`
      : 'Search for movies and TV shows on Framely. Find your favorite content to stream.',
    type: 'website',
  });

  useEffect(() => {
    if (!query) {
      setResults([]);
      setError(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    const encodedQuery = encodeURIComponent(query);
    const backendUrl =
      import.meta.env.VITE_BACKEND_URL ||
      (import.meta.env.PROD ? '' : 'http://localhost:3001');

    async function fetchSearchResults() {
      setLoading(true);
      setError(null);

      try {
        let filtered: Movie[] | null = null;

        try {
          const proxyRes = await http.get(
            `${backendUrl}/api/tmdb/search/multi?query=${encodedQuery}&include_adult=false&page=1`,
            { timeout: 10000 }
          );
          if (Array.isArray(proxyRes.data?.results)) {
            filtered = filterPlayableResults(proxyRes.data.results);
          }
        } catch (proxyErr) {
          logger.warn('Search proxy request failed, trying direct TMDB:', proxyErr);
        }

        if (filtered === null) {
          const tmdbApiKey = import.meta.env.VITE_TMDB_API_KEY;
          if (!tmdbApiKey) {
            throw new Error('TMDB API key is not configured');
          }
          const fallbackRes = await http.get(
            `https://api.themoviedb.org/3/search/multi?api_key=${encodeURIComponent(tmdbApiKey)}&query=${encodedQuery}&include_adult=false&page=1`,
            { timeout: 10000 }
          );
          filtered = filterPlayableResults(fallbackRes.data?.results);
        }

        if (cancelled) return;
        setResults(filtered);
      } catch (err) {
        if (cancelled) return;
        logger.error('Failed to fetch search results:', err);
        setResults([]);
        setError("We couldn't load search results right now. Please try again.");
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchSearchResults();

    return () => {
      cancelled = true;
    };
  }, [query, retryCount]);

  return (
    <div className="relative min-h-screen w-full bg-[#0a0a0a] pt-24 pb-24">
      <Navbar />
      <div className="px-4 md:px-10">
        <h2 className="text-white text-2xl md:text-3xl font-bold mb-6">
          {query ? (
            <>
              Search Results for: <span className="text-gray-400">{query}</span>
            </>
          ) : (
            'Search'
          )}
        </h2>

        {!query ? (
          <div className="text-gray-400 text-center mt-20">
            <p>Enter a search term to find movies and TV shows.</p>
          </div>
        ) : loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-y-6 gap-x-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="w-full aspect-video rounded-2xl" />
            ))}
          </div>
        ) : error ? (
          <div className="max-w-md mx-auto mt-16 p-6 rounded-2xl bg-white/5 border border-white/10 text-center">
            <p className="text-gray-300 text-sm mb-4">{error}</p>
            <button
              type="button"
              onClick={() => setRetryCount((c) => c + 1)}
              className="rounded-full bg-neutral-200 hover:bg-white active:scale-95 text-black font-bold text-sm px-5 py-2 transition-[transform,background-color] cursor-pointer"
            >
              Try Again
            </button>
          </div>
        ) : results.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-y-6 gap-x-4">
            {results.map((movie) => (
              <MovieCard
                key={`${movie.media_type || (movie.name ? 'tv' : 'movie')}-${movie.id}`}
                movie={movie}
                isGrid
              />
            ))}
          </div>
        ) : (
          <div className="text-gray-400 text-center mt-20">
            <p>No results found for "{query}".</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default Search;
