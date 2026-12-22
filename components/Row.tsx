import React, { useRef, useState } from "react";
import { RowProps } from "../types";
import MovieCard from "./MovieCard";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Skeleton from "./Skeleton";

const Row: React.FC<RowProps> = ({
  title,
  movies,
  loading,
  isLargeRow = false,
  watchPathPrefix,
  hideCardTitle = false,
  disableTrailer = false,
}) => {
  const rowRef = useRef<HTMLDivElement>(null);
  const [isMoved, setIsMoved] = useState(false);
  
  // Safety check: ensure movies is always an array
  const safeMovies = movies || [];

  const handleClick = (direction: "left" | "right") => {
    setIsMoved(true);
    if (rowRef.current) {
      const { scrollLeft, clientWidth } = rowRef.current;
      const scrollTo =
        direction === "left"
          ? scrollLeft - clientWidth
          : scrollLeft + clientWidth;

      rowRef.current.scrollTo({ left: scrollTo, behavior: "smooth" });
    }
  };

  // Generate unique ID for accessibility
  const sectionId = `row-${title.toLowerCase().replace(/[^a-z0-9]/g, "-")}`;

  return (
    <section
      className="row-section h-fit px-4 md:px-14 mb-5 sm:mb-7 group relative"
      aria-labelledby={sectionId}
    >
      <h2 
        id={sectionId}
        className="w-auto cursor-pointer text-base sm:text-lg md:text-[25px] font-bold text-white hover:text-neutral-200 transition duration-200 mb-2 sm:mb-3 pointer-events-auto inline-flex items-center gap-1 group/title"
      >
        {title}
      </h2>

      <div className="relative -ml-1 md:-ml-2">
        <ChevronLeft
          className={`absolute top-0 bottom-0 left-0 z-40 m-auto h-8 w-8 md:h-10 md:w-10 cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity pointer-events-auto bg-black/60 hover:bg-white/20 border border-white/10 backdrop-blur-md text-white rounded-full p-1.5 ${
            !isMoved && "hidden"
          }`}
          onClick={() => handleClick("left")}
        />
        <div
          ref={rowRef}
          className="row-scroll-container flex items-center space-x-2 overflow-x-auto scrollbar-hide px-1 md:px-2"
        >
          {loading
            ? Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="pointer-events-auto">
                  <Skeleton
                    className={
                      isLargeRow
                        ? "min-w-[155px] sm:min-w-[180px] h-[232px] sm:h-[270px]"
                        : "min-w-[200px] sm:min-w-[220px] md:min-w-[260px] h-[120px] sm:h-[132px] md:h-[160px]"
                    }
                  />
                </div>
              ))
            : safeMovies.map((movie, index) => (
                <MovieCard
                  key={movie.id}
                  movie={movie}
                  isLargeRow={isLargeRow}
                  index={index}
                  total={safeMovies.length}
                  rowKey={sectionId}
                  watchPathPrefix={watchPathPrefix}
                  hideTitle={hideCardTitle}
                  disableTrailer={disableTrailer}
                />
              ))}
        </div>

        <ChevronRight
          className="absolute top-0 bottom-0 right-0 z-40 m-auto h-8 w-8 md:h-10 md:w-10 cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity pointer-events-auto bg-black/60 hover:bg-white/20 border border-white/10 backdrop-blur-md text-white rounded-full p-1.5"
          onClick={() => handleClick("right")}
        />
      </div>
    </section>
  );
};

export default Row;
