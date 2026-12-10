'use client';

import { useEffect, useState } from 'react';
import { Snowfall, type SnowfallProps } from 'falling-snow/react';
import SnowAccumulation from './SnowAccumulation';
import Snowman from './Snowman';

export default function FallingSnowEffect(props: SnowfallProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  return (
    <>
      <SnowAccumulation />
      <Snowman />
      <Snowfall
        fullScreen
        flake="classic"
        count={30}
        speed={0.7}
        wind={0.2}
        size={[10, 22]}
        depth={0}
        opacity={[0.45, 0.9]}
        spin={0.8}
        sway={0.8}
        colors={['#ffffff', '#e2f1ff', '#edf6ff']}
        {...props}
      />
    </>
  );
}
