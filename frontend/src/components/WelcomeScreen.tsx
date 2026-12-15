import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

export default function WelcomeScreen() {
  const [isVisible, setIsVisible] = useState(() => {
    return !sessionStorage.getItem('truth_lens_visited');
  });
  const [hasStarted, setHasStarted] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!isVisible) return;
    sessionStorage.setItem('truth_lens_visited', 'true');

    const video = videoRef.current;
    if (video) {
      video.defaultMuted = true;
      video.muted = true;
      video.play().catch(() => {
        // Browser blocked autoplay; user can click anywhere to skip
      });
    }

    // Safety fallback timeout in case video never ends or autoplay is blocked
    const maxTimer = setTimeout(() => {
      setIsVisible(false);
    }, 12000);

    return () => clearTimeout(maxTimer);
  }, [isVisible]);

  const dismissScreen = () => {
    setIsVisible(false);
  };

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          onClick={dismissScreen}
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5, ease: 'easeInOut' }}
          className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#06080B] overflow-hidden cursor-pointer"
        >
          {!hasStarted && (
            <div className="relative z-10 flex flex-col items-center gap-3 text-zinc-300">
              <div className="w-8 h-8 rounded-full border-2 border-teal-500 border-t-transparent animate-spin" />
              <span className="text-xs font-mono tracking-wider uppercase text-zinc-400">
                Initializing TruthLens...
              </span>
            </div>
          )}

          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            preload="auto"
            onPlaying={() => setHasStarted(true)}
            onEnded={dismissScreen}
            onError={dismissScreen}
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${
              hasStarted ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <source src="/intro-video.mp4" type="video/mp4" />
          </video>

          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/35 pointer-events-none" />

          <div className="absolute bottom-8 inset-x-0 px-6 flex items-center justify-between max-w-6xl mx-auto z-10">
            <div className="text-left">
              <div className="text-white font-semibold text-base tracking-tight">TruthLens</div>
              <div className="text-zinc-300 text-xs">Content Authenticity &amp; Media Forensics</div>
            </div>
            <button
              type="button"
              onClick={dismissScreen}
              className="px-4 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 backdrop-blur-sm border border-white/25 text-white text-xs font-medium transition-colors"
            >
              Skip Intro
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
