"use client";

import React, { useEffect } from "react";
import gsap from "gsap";
import ScrollTrigger from "gsap/ScrollTrigger";
import "./SecondSection.css";

gsap.registerPlugin(ScrollTrigger);

export default function SecondSection() {
  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.to("#main-image-secondSection-chapter1", {
        y: "200px",
        ease: "none",
        scrollTrigger: {
          trigger: ".main-second-section-chatper-1",
          start: "top bottom",
          end: "bottom top",
          scrub: true,
          invalidateOnRefresh: true,
        },
      });
    });

    const refresh = () => ScrollTrigger.refresh();
    if (document.readyState === "complete") refresh();
    else window.addEventListener("load", refresh);
    document.fonts?.ready.then(refresh);

    return () => {
      window.removeEventListener("load", refresh);
      ctx.revert();
    };
  }, []);

  return (
    <div className="main-second-section-chatper-1">
      <div className="secondSection-chatper-1">
        <div className="left-secondSection-chapter-1">
          <div className="txt-grp-xcpaw">
            <img
              src="https://cdn.hackclub.com/01a26041-723a-7828-9b2c-b6908dfe626f/EVERYTHING.svg"
              alt="EVERYTHING"
            />
            <img
              src="https://cdn.hackclub.com/01a26044-5e94-765c-87a7-481052d05355/STARTS.svg"
              alt="STARTS"
            />
            <img
              src="https://cdn.hackclub.com/01a26044-9068-769c-8886-243e29b63115/SOMEWHERE..svg"
              alt="SOMEWHERE."
            />
          </div>
          <div className="bottom-txt-grp-aiuex">
            <span>April 30, 1991</span>
            <h2>A LEGEND WAS BORN</h2>
          </div>
        </div>
        <div className="right-secondSection-chapter-1">
          <img
            id="micro-graphic-1"
            src="https://cdn.hackclub.com/01a26086-41d9-7a61-a088-f1c3c404bcdb/travisScottTextMicroGraphics.svg"
            alt="Travis Scott Micro Graphic"
          />
          <img
            id="main-image-secondSection-chapter1"
            src="https://cdn.hackclub.com/01a26074-97da-74cf-8c42-efa01baba523/travisScott-with-dad.png"
            alt="Travis Scott playing drums with his dad."
          />
        </div>
      </div>
    </div>
  );
}
