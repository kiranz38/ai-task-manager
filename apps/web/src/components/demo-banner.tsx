'use client';

import { useEffect, useState } from 'react';

export function DemoBanner() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const provider = localStorage.getItem('forge_provider');
    if (!provider) {
      setShow(true);
    } else {
      try {
        const p = JSON.parse(provider);
        setShow(!p?.apiKey);
      } catch {
        setShow(true);
      }
    }

    const handler = () => {
      const provider = localStorage.getItem('forge_provider');
      if (!provider) {
        setShow(true);
      } else {
        try {
          const p = JSON.parse(provider);
          setShow(!p?.apiKey);
        } catch {
          setShow(true);
        }
      }
    };
    window.addEventListener('forge-settings-changed', handler);
    return () => window.removeEventListener('forge-settings-changed', handler);
  }, []);

  if (!show) return null;

  return (
    <div className="bg-forge-warning/10 border-b border-forge-warning/20 px-4 py-2 text-center text-sm text-forge-warning shrink-0">
      Connect your AI provider to enable execution.
    </div>
  );
}
