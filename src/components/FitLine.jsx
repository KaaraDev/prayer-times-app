import { useLayoutEffect, useRef } from "react";

// Text, der garantiert in einer Zeile bleibt: normalerweise in voller Größe,
// nur wenn er breiter als der Platz ist, wird er passend verkleinert.
export function FitLine({ children, className = "", as = "span", ...props }) {
  const Tag = as;
  const outer = useRef(null);
  const inner = useRef(null);

  useLayoutEffect(() => {
    const fit = () => {
      const ratio = outer.current.clientWidth / inner.current.offsetWidth;
      inner.current.style.transform = ratio < 1 ? `scale(${ratio})` : "";
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(outer.current);
    observer.observe(inner.current);
    return () => observer.disconnect();
  }, []);

  return (
    <Tag ref={outer} className={`block w-full min-w-0 whitespace-nowrap ${className}`} {...props}>
      <span ref={inner} className="inline-block origin-left align-top">{children}</span>
    </Tag>
  );
}
