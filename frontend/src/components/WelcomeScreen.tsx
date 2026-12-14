import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

export default function WelcomeScreen() {
  const [isVisible, setIsVisible] = useState(() => {
    return !sessionStorage.getItem('truth_lens_visited');
  });

  useEffect(() => {
    if (isVisible) {
      sessionStorage.setItem('truth_lens_visited', 'true');
      const timer = setTimeout(() => {
        setIsVisible(false);
      }, 8000);
      return () => clearTimeout(timer);
    }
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
          transition={{ duration: 0.6, ease: 'easeInOut' }}
          className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-black overflow-hidden cursor-pointer"
        >
          <video
            autoPlay
            muted
            playsInline
            preload="auto"
            className="absolute inset-0 w-full h-full object-cover"
            onEnded={dismissScreen}
          >
            <source src="/intro-video.mp4" type="video/mp4" />
          </video>

          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/35" />

          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6, duration: 0.6 }}
            className="absolute bottom-10 inset-x-0 px-6 flex items-center justify-between max-w-6xl mx-auto z-10"
          >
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
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
