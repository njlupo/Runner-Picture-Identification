import React from 'react';

const CartoonFilters = () => {
  return (
    <svg style={{ position: 'absolute', width: 0, height: 0 }}>
      <defs>
        {/* Main cartoon effect */}
        <filter id="cartoon-edges" colorInterpolationFilters="sRGB">
          {/* Initial color boost */}
          <feColorMatrix type="matrix"
            values="1.6 0 0 0 -0.2
                    0 1.6 0 0 -0.2
                    0 0 1.6 0 -0.2
                    0 0 0 1 0"
            result="boosted" />

          {/* Strong edge detection */}
          <feConvolveMatrix order="3" preserveAlpha="true" 
            kernelMatrix="-4 -4 -4
                         -4 36 -4
                         -4 -4 -4"
            in="boosted"
            result="edges" />

          {/* Dramatic color steps */}
          <feComponentTransfer in="boosted" result="posterized1">
            <feFuncR type="discrete" tableValues="0 0.3 0.6 0.8 1" />
            <feFuncG type="discrete" tableValues="0 0.3 0.6 0.8 1" />
            <feFuncB type="discrete" tableValues="0 0.3 0.6 0.8 1" />
          </feComponentTransfer>

          {/* Blend edges with posterized */}
          <feBlend mode="multiply" in="edges" in2="posterized1" result="edgyColors" />

          {/* Additional color quantization */}
          <feComponentTransfer in="edgyColors" result="posterized2">
            <feFuncR type="discrete" tableValues="0 0.5 1" />
            <feFuncG type="discrete" tableValues="0 0.5 1" />
            <feFuncB type="discrete" tableValues="0 0.5 1" />
          </feComponentTransfer>

          {/* Comic-style pattern */}
          <feTurbulence baseFrequency="0.9" numOctaves="3" seed="5" type="fractalNoise"
            result="noise" />
          <feColorMatrix in="noise" type="matrix"
            values="1 0 0 0 0
                    0 1 0 0 0
                    0 0 1 0 0
                    0 0 0 0.15 0"
            result="dots" />
          <feBlend mode="overlay" in="posterized2" in2="dots" result="dotted" />

          {/* Bold contrast enhancement */}
          <feComponentTransfer in="dotted">
            <feFuncR type="gamma" amplitude="1.3" exponent="1.2" />
            <feFuncG type="gamma" amplitude="1.3" exponent="1.2" />
            <feFuncB type="gamma" amplitude="1.3" exponent="1.2" />
          </feComponentTransfer>
        </filter>

        {/* Additional edge highlighting */}
        <filter id="edge-boost">
          <feConvolveMatrix order="3" preserveAlpha="true"
            kernelMatrix="-2 -2 -2
                         -2 20 -2
                         -2 -2 -2"
            result="edges" />
          <feColorMatrix in="edges" type="matrix"
            values="1 0 0 0 0
                    0 1 0 0 0
                    0 0 1 0 0
                    0 0 0 5 -1" />
        </filter>

        {/* Comic dot pattern */}
        <pattern id="comic-dots" x="0" y="0" width="10" height="10" patternUnits="userSpaceOnUse">
          <circle cx="5" cy="5" r="1.5" fill="black" opacity="0.1" />
        </pattern>
      </defs>
    </svg>
  );
};

export default CartoonFilters;