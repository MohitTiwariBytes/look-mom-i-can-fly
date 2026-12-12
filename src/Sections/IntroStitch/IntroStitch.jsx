"use client";

import React, { useEffect, useState } from "react";
import TapToStart from "@/Sections/TapToStart/TapToStart";
import Intro from "@/Sections/Intro/Intro";

export default function IntroStitch() {
  const [started, setStarted] = useState(false);

  useEffect(() => {
    if (started) return;

    // Listen on the whole window so a tap anywhere on the screen counts
    const handleTap = () => setStarted(true);
    window.addEventListener("pointerdown", handleTap, { once: true });

    return () => window.removeEventListener("pointerdown", handleTap);
  }, [started]);

  return started ? <Intro /> : <TapToStart />;
}
