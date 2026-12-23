import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { Navbar } from './components/Navbar';
import { AmbientCanvasBackdrop } from './components/effects/AmbientCanvasBackdrop';
import { HomePage } from './pages/HomePage';

const PlayPage = lazy(() => import('./pages/PlayPage'));

function PlayPageFallback() {
  return (
    <main id="main-content" className="page-container py-16">
      <div className="h-[460px] w-full animate-pulse rounded-[24px] border border-black/[0.06] bg-white/75" />
    </main>
  );
}

function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

export function App() {
  return (
    <MotionConfig reducedMotion="never">
      <BrowserRouter>
        <ScrollManager />
        <div className="relative min-h-dvh bg-transparent text-[#1d1d1f]">
          <AmbientCanvasBackdrop />
          <Navbar />
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route
              path="/play/:slug"
              element={
                <Suspense fallback={<PlayPageFallback />}>
                  <PlayPage />
                </Suspense>
              }
            />
            <Route path="*" element={<HomePage />} />
          </Routes>
        </div>
      </BrowserRouter>
    </MotionConfig>
  );
}

export default App;
