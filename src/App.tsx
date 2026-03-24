import { useState } from 'react';
import { Component as VHSHero } from '@/components/ui/vhs-hero-section';
import './App.css';

function App() {
  const [activeView, setActiveView] = useState<'home' | 'experiment'>('home');

  const goHome = () => {
    setActiveView('home');
  };

  return (
    <VHSHero
      activeView={activeView}
      setActiveView={setActiveView}
      goHome={goHome}
    />
  );
}

export default App;
