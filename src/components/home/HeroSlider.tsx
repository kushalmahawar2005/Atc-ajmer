"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Slide } from "@/lib/content/site";

const AUTOPLAY_MS = 5000;
const SWIPE_THRESHOLD = 40;

export default function HeroSlider({ slides: sliderImages }: { slides: Slide[] }) {
  const [current, setCurrent] = useState(0);
  const touchStartX = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startAutoplay = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(
      () => setCurrent((index) => (index + 1) % sliderImages.length),
      AUTOPLAY_MS,
    );
  }, [sliderImages.length]);

  useEffect(() => {
    startAutoplay();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [startAutoplay]);

  // Any manual navigation restarts the 5s timer, as on the live site.
  const goTo = useCallback(
    (index: number) => {
      setCurrent(((index % sliderImages.length) + sliderImages.length) % sliderImages.length);
      startAutoplay();
    },
    [startAutoplay, sliderImages.length],
  );

  return (
    <div className="hero-section">
      <div
        className="slider"
        onTouchStart={(event) => {
          touchStartX.current = event.changedTouches[0].clientX;
        }}
        onTouchEnd={(event) => {
          const diff = touchStartX.current - event.changedTouches[0].clientX;
          if (Math.abs(diff) > SWIPE_THRESHOLD) goTo(current + (diff > 0 ? 1 : -1));
        }}
      >
        {sliderImages.map((slide, index) => {
          const image = (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={slide.src}
              alt={slide.alt}
              fetchPriority={index === 0 ? "high" : "auto"}
              loading={index === 0 ? "eager" : "lazy"}
            />
          );
          return (
          <div
            key={`${slide.src}-${index}`}
            className={`slide${index === current ? " active" : ""}`}
            style={{ ["--slide-bg" as string]: `url('${slide.src}')` }}
          >
            {/* Plain <img>: the slider crops these with object-fit and a blurred
                background layer, so Next's optimiser buys nothing here. */}
            {slide.href ? (
              <a href={slide.href} className="slide-link" tabIndex={index === current ? 0 : -1}>
                {image}
              </a>
            ) : (
              image
            )}
          </div>
          );
        })}

        <button
          className="slider-arrow slider-prev"
          aria-label="Previous slide"
          onClick={() => goTo(current - 1)}
        >
          ❮
        </button>
        <button
          className="slider-arrow slider-next"
          aria-label="Next slide"
          onClick={() => goTo(current + 1)}
        >
          ❯
        </button>
      </div>
    </div>
  );
}
