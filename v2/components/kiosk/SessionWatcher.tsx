"use client";

import { useEffect, useRef } from "react";

/**
 * Notices when the order flow reaches its confirmation screen.
 *
 * Read from the DOM rather than plumbed through the flow's state: the flow is
 * shared with the website and should not have to know a kiosk exists. The
 * confirmation is the one screen that announces itself in the accessibility
 * tree, so it is already a reliable signal.
 */
export default function SessionWatcher({
  onFinished,
  children,
}: {
  onFinished: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    const check = () => {
      if (node.querySelector("[data-quote-confirmed]")) onFinished();
    };

    check();
    const observer = new MutationObserver(check);
    observer.observe(node, { childList: true, subtree: true });

    return () => observer.disconnect();
  }, [onFinished]);

  return <div ref={ref}>{children}</div>;
}
