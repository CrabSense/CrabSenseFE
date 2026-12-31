import { createContext, useContext, useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { SectionReady } from "../../hooks/sectionReady";

const RevealContext = createContext(true);

// If used outside PageReveal, animation remains enabled.
export function useRevealActive() {
  return useContext(RevealContext);
}

function PageReveal({ children, delay = 0, className = "", threshold = 0.08, preload = false }) {
  const elementRef = useRef(null);
  const [isVisible, setIsVisible] = useState(false);
  const [near, setNear] = useState(false);

  useEffect(() => {
    if (!preload || isVisible || !("IntersectionObserver" in window)) return;
    const ahead = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setNear(true);
        ahead.disconnect();
      }
    }, { rootMargin: "600px 0px" });
    ahead.observe(elementRef.current);
    return () => ahead.disconnect();
  }, [preload, isVisible]);

  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;

    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    if (mediaQuery.matches || !("IntersectionObserver" in window)) {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      {
        threshold,
        rootMargin: "0px 0px -30px 0px",
      },
    );

    observer.observe(element);

    return () => observer.disconnect();
  }, [threshold]);

  return (
    <RevealContext.Provider value={isVisible}>
      <div
        ref={elementRef}
        className={[
          "min-w-0",
          "page-scroll-reveal",
          isVisible ? "is-visible" : "",
          className,
        ].join(" ")}
        style={{
          "--reveal-delay": `${delay}ms`,
        }}
      >
        <SectionReady.Provider value={!preload || near || isVisible}>
          {children}
        </SectionReady.Provider>
      </div>
    </RevealContext.Provider>
  );
}

PageReveal.propTypes = {
  children: PropTypes.node, delay: PropTypes.number, className: PropTypes.string,
  threshold: PropTypes.number, preload: PropTypes.bool,
};
export default PageReveal;
