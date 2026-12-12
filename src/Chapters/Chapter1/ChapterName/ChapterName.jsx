"use client";

import React, { useEffect, useRef, useState } from "react";
import "./ChapterName.css";
import gsap from "gsap";
import Clouds from "@/Components/Clouds/Clouds";

const FLIGHT_COLORS = {
  cloudColor: "#82A0B2",
  shadowColor: "#0D181A",
  skyColorTop: "#273737",
  skyColorBottom: "#364949",
};

export const DEFAULT_CLOUD_SETTINGS = {
  // Sky: gradient from top to bottom. Use the same hex for a solid sky.
  skyColorTop: "#273737",
  skyColorBottom: "#364949",
  skyOpacity: 100, // %

  // Lit parts of the clouds
  cloudColor: "#82A0B2",
  cloudOpacity: 100, // %

  // Dark / shaded parts of the clouds
  shadowColor: "#0D181A",
  shadowOpacity: 100, // %

  // Shape & motion
  scale: 1.1, // bigger = smaller, more numerous clouds
  speed: 0.02, // drift speed
  cover: 0.2, // how much of the sky is covered (0 - 1)
  density: 8.0, // how solid / opaque the clouds look
  darkness: 0.5, // base brightness of clouds (0 = fully shadow colour)
  lightness: 0.6, // how much highlights push toward the cloud colour
  skyTint: 0.5, // how much the sky colour bleeds into the clouds (0 - 1)
};

// How far outside the viewport the clouds get mounted / unmounted.
// "100% 0px" = one full screen height above and below the viewport, so the
// clouds are already running before this section scrolls back into view.
const CLOUDS_ROOT_MARGIN = "100% 0px";

export default function Chapter1Name() {
  const sectionRef = useRef(null);
  // Starts mounted: this section is at the top of the page
  const [cloudsMounted, setCloudsMounted] = useState(true);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => setCloudsMounted(entry.isIntersecting),
      { rootMargin: CLOUDS_ROOT_MARGIN },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="main-chapter1-name" ref={sectionRef}>
      <div className="background-grp-chapter1">
        {cloudsMounted && (
          <Clouds
            settings={DEFAULT_CLOUD_SETTINGS}
            active={true}
            resume={true}
            scrollBoost={true}
          />
        )}
        <img
          src="https://cdn.hackclub.com/01a25987-11ac-72d0-9bb2-192f191a81d6/Chapter1Background.png"
          alt="Sky Background"
        />
      </div>
      <img
        id="travisScott1"
        src="https://cdn.hackclub.com/01a25a41-2dac-7f8a-a30e-851462eca773/travis1.png"
        alt="Travis Scott Smoking"
      />
      <div className="txt-grp-chapter1Name">
        <img
          src="https://cdn.hackclub.com/01a25a46-72a2-7b15-830f-31da2d95ad84/CHAPTER%20%231.png"
          alt=""
        />
        <span>Before The Noise</span>
      </div>
    </div>
  );
}
