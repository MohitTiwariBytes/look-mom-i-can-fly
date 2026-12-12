"use client";

import React, { useEffect, useRef, useState } from "react";
import "./Intro.css";
import LinkText from "@/Components/LinkText";
import Clouds from "@/Components/Clouds/Clouds";
import gsap from "gsap";
import { play } from "cuelume";
import { useRouter } from "next/navigation";

// ---- Exit animation timing (seconds) ----
// When the audio starts playing (after the button is clicked)
const AUDIO_START = 0.6;
// When the clouds start forming (after the disclaimer and button are gone)
const CLOUDS_START = 0.3;
// When the image removal starts (currently disabled)
const IMG_REMOVE_START = 0.6;
// Delay before each image disappears, in order: LOOK, MOM, I, CAN, FLY.
// The first value is the gap between the audio starting and LOOK vanishing.
const IMG_REMOVE_DELAYS = [0.5, 0.7, 1, 1.1, 1.2];
// Wait after everything is done before going to /chapter1
const REDIRECT_DELAY = 0;

// ---- Take-off sound ----
// Plays (once, all the way through) as soon as the clouds finish forming
const TAKE_OFF_SOUND_VOLUME = 0.3; // 0 - 1

// ---- Sky image background ----
// Fades in together with the flight colour change, up to this opacity
const SKY_IMAGE_MAX_OPACITY = 0.3;

// ---- Logo shake during the flight ----
// Shake strength in px: SHAKE_MIN at normal speed, SHAKE_MAX at peak speed
const SHAKE_MIN = 1;
const SHAKE_MAX = 4;
// Small random rotation (degrees) at peak speed. 0 = no rotation
const SHAKE_ROTATION = 0.6;
// How many times per second the shake moves: SHAKE_RATE_MIN at normal
// speed, up to SHAKE_RATE_MAX at peak speed (faster flight = faster shake)
const SHAKE_RATE_MIN = 8;
const SHAKE_RATE_MAX = 60;

// ---- Logo disappearing after the flight ----
// Wait after the flight ends before all the images disappear together
const LOGO_HIDE_START = 0.3;

// ---- Redirect to /chapter1 ----
// Happens once everything is done: the flight, the sky image fade-in and the
// logo disappearing (and the take-off sound, if WAIT_FOR_TAKE_OFF_SOUND).
// REDIRECT_DELAY (above) is the extra wait after that before redirecting.
// true = let the take-off sound play to the end before redirecting
const WAIT_FOR_TAKE_OFF_SOUND = true;

export default function Intro() {
  const router = useRouter();
  const groupRef = useRef(null);
  const lookMomICanFlyAudioRef = useRef(null);
  const takeOffAudioRef = useRef(null);
  const skyImageRef = useRef(null);

  // Redirect once every step has finished
  const doneRef = useRef({
    skyImage: false,
    logoHidden: false,
    takeOffSound: !WAIT_FOR_TAKE_OFF_SOUND,
    redirected: false,
  });
  const markDone = (step) => {
    const done = doneRef.current;
    done[step] = true;
    if (
      done.skyImage &&
      done.logoHidden &&
      done.takeOffSound &&
      !done.redirected
    ) {
      done.redirected = true;
      gsap.delayedCall(REDIRECT_DELAY, () => router.push("/chapter1"));
    }
  };

  // Sky image fades in in step with the cloud colour change (p = 0 -> 1)
  const handleColorChange = (p) => {
    if (skyImageRef.current)
      skyImageRef.current.style.opacity = p * SKY_IMAGE_MAX_OPACITY;
    if (p >= 1) markDone("skyImage");
  };

  // Clouds finished forming: play the take-off sound
  const handleCloudsFormed = () => {
    const audio = takeOffAudioRef.current;
    if (!audio) return markDone("takeOffSound");
    audio.volume = TAKE_OFF_SOUND_VOLUME;
    audio.currentTime = 0;
    // If the browser blocks the sound, don't hold up the redirect
    audio.play().catch(() => markDone("takeOffSound"));
  };
  const [showClouds, setShowClouds] = useState(false);
  const shakeRef = useRef({ intensity: 0, tick: null });

  // Shake the logo images while the clouds fly past
  const handleFlightStart = () => {
    const imgs = groupRef.current?.querySelectorAll("img");
    if (!imgs) return;
    let last = 0;
    const tick = (time) => {
      // k = current flight speed, 0 (normal) -> 1 (peak)
      const k = shakeRef.current.intensity;
      const rate = SHAKE_RATE_MIN + (SHAKE_RATE_MAX - SHAKE_RATE_MIN) * k;
      if (time - last < 1 / rate) return;
      last = time;
      const amp = SHAKE_MIN + (SHAKE_MAX - SHAKE_MIN) * k;
      imgs.forEach((img) => {
        gsap.set(img, {
          x: gsap.utils.random(-amp, amp),
          y: gsap.utils.random(-amp, amp),
          rotation: gsap.utils.random(-1, 1) * SHAKE_ROTATION * k,
        });
      });
    };
    shakeRef.current.tick = tick;
    gsap.ticker.add(tick);
  };

  const handleFlightUpdate = (intensity) => {
    shakeRef.current.intensity = intensity;
  };

  // Flight finished: stop shaking, then hide all the images at once
  const handleFlightEnd = () => {
    const { tick } = shakeRef.current;
    if (tick) gsap.ticker.remove(tick);
    shakeRef.current.tick = null;

    const imgs = groupRef.current?.querySelectorAll("img");
    if (!imgs) return;
    gsap.to(imgs, {
      x: 0,
      y: 0,
      rotation: 0,
      duration: 0.2,
      ease: "power2.out",
    });

    // All images disappear at the same moment
    gsap.to(imgs, {
      opacity: 0,
      duration: 0,
      delay: LOGO_HIDE_START,
      onComplete: () => {
        play("type", { volume: 0.2 });
        markDone("logoHidden");
      },
    });
  };

  // Stop the shake if the page unmounts mid-flight
  useEffect(() => {
    const shake = shakeRef.current;
    return () => {
      if (shake.tick) gsap.ticker.remove(shake.tick);
    };
  }, []);

  const handleRedirect = () => {
    const group = groupRef.current;
    if (!group) return;
    const imgs = group.querySelectorAll("img");

    gsap.to(".disclaimer-intro", {
      opacity: 0,
      duration: 0,
      onComplete: () => play("type", { volume: 0.2 }),
    });
    gsap.to(".enterButton", {
      opacity: 0,
      duration: 0,
      delay: 0.2,
      onComplete: () => play("type", { volume: 0.2 }),
    });

    // Clouds form once only the logo images remain
    gsap.delayedCall(CLOUDS_START, () => setShowClouds(true));

    // Play the audio once the disclaimer and button are gone (muted for now)
    // gsap.delayedCall(AUDIO_START, () => {
    //   const audio = lookMomICanFlyAudioRef.current;
    //   if (!audio) return;
    //   audio.currentTime = 0;
    //   audio.play().catch(() => {});
    // });

    // ---- Image removal + redirect (disabled for now) ----
    // // Time (in seconds of audio) at which each image disappears,
    // // built by adding up the gaps in IMG_REMOVE_DELAYS.
    // let acc = 0;
    // const hideAt = Array.from(imgs, (_, i) => {
    //   acc += IMG_REMOVE_DELAYS[i] ?? IMG_REMOVE_DELAYS.at(-1) ?? 0.2;
    //   return acc;
    // });

    // // Image removal: starts after IMG_REMOVE_START, plays the audio first,
    // // then hides each image when the audio reaches its time. Following the
    // // audio's own clock keeps the words in sync even if the mp3 buffers.
    // gsap.delayedCall(IMG_REMOVE_START, () => {
    //   const audio = lookMomICanFlyAudioRef.current;
    //   let audioFailed = !audio;
    //   let startMs = performance.now();

    //   if (audio) {
    //     audio.currentTime = 0;
    //     audio.play().catch(() => {
    //       audioFailed = true;
    //     });
    //   }

    //   let next = 0;
    //   const tick = () => {
    //     // If the audio finishes before the last word, keep counting on a timer
    //     if (!audioFailed && audio.ended) {
    //       audioFailed = true;
    //       startMs = performance.now() - audio.duration * 1000;
    //     }
    //     const t = audioFailed
    //       ? (performance.now() - startMs) / 1000
    //       : audio.currentTime;

    //     while (next < imgs.length && t >= hideAt[next]) {
    //       gsap.set(imgs[next], { opacity: 0 });
    //       play("type", { volume: 0.2 });
    //       next++;
    //     }

    //     if (next >= imgs.length) {
    //       gsap.ticker.remove(tick);
    //       // Wait this long after the last image disappears before redirecting
    //       gsap.delayedCall(REDIRECT_DELAY, () => router.push("/chapter1"));
    //     }
    //   };
    //   gsap.ticker.add(tick);
    // });
  };

  useEffect(() => {
    const group = groupRef.current;
    const imgs = group.querySelectorAll("img");

    // x: () => group.offsetWidth / 2

    const ctx = gsap.context(() => {
      gsap.set(imgs, { opacity: 0 });

      gsap.to(imgs, {
        opacity: 1,
        stagger: {
          each: 0.2,
          onComplete: () => play("type", { volume: 0.2 }),
        },
        delay: 0.2,
        ease: "none",
        duration: 0,
      });
    }, group);

    return () => ctx.revert();
  }, []);

  return (
    <div className="main-intro">
      <Clouds
        active={showClouds}
        formationAnimation={true}
        flight={true}
        onFlightStart={handleFlightStart}
        onFlightUpdate={handleFlightUpdate}
        onFlightEnd={handleFlightEnd}
        onFormed={handleCloudsFormed}
        onColorChange={handleColorChange}
        shareState={true}
      />
      {/* Above the clouds, below the logo / button / disclaimer */}
      <img
        ref={skyImageRef}
        className="sky-image-intro"
        src="https://cdn.hackclub.com/01a25a30-e4ae-7df7-b67f-a1979dbf8fd4/skyImage.png"
        alt=""
        aria-hidden="true"
      />
      <div className="logo-intro">
        <audio
          className="look-mom-i-can-fly-audio"
          ref={lookMomICanFlyAudioRef}
          preload="auto"
          src="https://cdn.hackclub.com/01a25996-629b-7f21-9e35-54ef1a182bb3/look-mom-i-can-fly2.mp3"
        ></audio>
        <audio
          className="take-off-audio"
          ref={takeOffAudioRef}
          onEnded={() => markDone("takeOffSound")}
          onError={() => markDone("takeOffSound")}
          preload="auto"
          src="https://cdn.hackclub.com/01a25a2e-ded1-7d0f-af40-0873128b655f/takeOffSoundMuffled.mp3"
        ></audio>

        <div className="logo-grp-1" ref={groupRef}>
          <img
            src="https://cdn.hackclub.com/01a25437-b423-75cf-9b24-7ad6ad5733c7/LOOK.png"
            alt="Logo's first word"
          />
          <img
            src="https://cdn.hackclub.com/01a25438-184d-7300-b1fa-480ead58a8a6/MOM.png"
            alt="Logo's second word"
          />
          <img
            src="https://cdn.hackclub.com/01a25438-4153-7b96-92da-3d1beeef2db5/I.png"
            alt="Logo's third word"
          />
          <img
            src="https://cdn.hackclub.com/01a25438-6296-74b1-90db-6d4c800b1384/CAN.png"
            alt="Logo's fourth word"
          />
          <img
            src="https://cdn.hackclub.com/01a25438-84ec-72c6-b176-d0bd6a186810/FLY.png"
            alt="Logo's fifth and last word"
          />
        </div>
        <LinkText
          onClick={() => {
            play("tap", { volume: 0.1 });
            handleRedirect();
          }}
          className={"enterButton"}
          textStyles={{
            fontWeight: "600",
            fontFamily: "Inter",
            fontSize: "20px",
            letterSpacing: "-0.03em",
            color: "#252525",
          }}
          text="Enter With Sound"
        ></LinkText>
      </div>

      <div className="disclaimer-intro">
        <span>
          This website is a fan-made visual experience of the documentary film{" "}
          <strong>“Travis Scott: Look Mom I Can Fly”</strong>. It is NOT
          affiliated with <strong>Travis Scott</strong>,{" "}
          <strong>Netflix</strong> or <strong>Cactus Jack Records®</strong> in
          any way.
        </span>
      </div>
    </div>
  );
}
