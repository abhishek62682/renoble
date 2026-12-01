import { useEffect, useRef } from "react";
import showcaseVideo from "@/assets/login-showcase.mp4";
import showcasePoster from "@/assets/login-showcase-poster.jpg";

/** Silent, endlessly looping video beside the login form. */
export function LoginShowcase() {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    // Browsers only autoplay a video that is muted at the moment play() is called.
    video.muted = true;
    const play = () => {
      if (video.paused) video.play().catch(() => {});
    };
    const restart = () => {
      video.currentTime = 0;
      play();
    };

    play();
    video.addEventListener("canplay", play);
    video.addEventListener("ended", restart);
    // Resume if the browser paused it (background tab, power saving, blocked autoplay).
    document.addEventListener("visibilitychange", play);
    document.addEventListener("pointerdown", play);
    document.addEventListener("keydown", play);

    return () => {
      video.removeEventListener("canplay", play);
      video.removeEventListener("ended", restart);
      document.removeEventListener("visibilitychange", play);
      document.removeEventListener("pointerdown", play);
      document.removeEventListener("keydown", play);
    };
  }, []);

  return (
    <video
      ref={videoRef}
      className="absolute inset-0 h-full w-full object-cover"
      src={showcaseVideo}
      poster={showcasePoster}
      autoPlay
      loop
      muted
      playsInline
      preload="auto"
      aria-hidden="true"
    />
  );
}
