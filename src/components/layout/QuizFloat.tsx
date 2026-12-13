"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * Edge tab that slides out from the right side, stacked above the Register
 * button. It loops between tucked-in (icon only) and slid-out, and also
 * slides out on hover or focus.
 */
export default function QuizFloat() {
  const pathname = usePathname();
  const [peek, setPeek] = useState(false);

  // Loop: tucked in for 3s, slid out for 10s, repeat.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const cycle = (open: boolean) => {
      setPeek(open);
      timer = setTimeout(() => cycle(!open), open ? 10_000 : 3_000);
    };
    cycle(false);
    return () => clearTimeout(timer);
  }, [pathname]);

  if (pathname === "/daily-quiz") return null;

  return (
    <Link
      href="/daily-quiz"
      className={`quiz-float${peek ? " is-open" : ""}`}
      aria-label="Attempt Daily Quiz"
    >
      <span className="quiz-float-icon">
        <i className="fas fa-brain" aria-hidden="true" />
      </span>
      <span className="quiz-float-label">Attempt Daily Quiz</span>
    </Link>
  );
}
