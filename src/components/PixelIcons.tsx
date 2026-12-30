import React from 'react';

// Common interface for all pixel art SVG icons
interface PixelIconProps {
  className?: string;
  size?: number;
}

// 1. Pixel Chick (Baby chick with sunny down, orange beak, eye)
export const PixelChick: React.FC<PixelIconProps> = ({ className = 'w-4 h-4', size }) => (
  <svg viewBox="0 0 12 12" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    {/* Dark brown outline */}
    <rect x="4" y="1" width="4" height="1" fill="#3b1302" />
    <rect x="3" y="2" width="1" height="4" fill="#3b1302" />
    <rect x="8" y="2" width="1" height="3" fill="#3b1302" />
    <rect x="2" y="5" width="2" height="4" fill="#3b1302" />
    <rect x="9" y="4" width="2" height="2" fill="#3b1302" />
    <rect x="8" y="6" width="2" height="3" fill="#3b1302" />
    <rect x="3" y="9" width="6" height="1" fill="#3b1302" />
    <rect x="4" y="10" width="1" height="2" fill="#3b1302" />
    <rect x="7" y="10" width="1" height="2" fill="#3b1302" />
    {/* Head & Body Yellow */}
    <rect x="4" y="2" width="4" height="4" fill="#facc15" />
    <rect x="3" y="6" width="6" height="3" fill="#facc15" />
    <rect x="5" y="2" width="2" height="1" fill="#fef08a" />
    {/* Eye */}
    <rect x="6" y="3" width="1" height="1" fill="#0f172a" />
    {/* Orange Beak */}
    <rect x="8" y="4" width="2" height="1" fill="#ea580c" />
    {/* Feet */}
    <rect x="4" y="10" width="2" height="1" fill="#ea580c" />
    <rect x="7" y="10" width="2" height="1" fill="#ea580c" />
  </svg>
);

// 2. Pixel Juvenile (Young chicken with sprouting comb)
export const PixelJuvenile: React.FC<PixelIconProps> = ({ className = 'w-4 h-4', size }) => (
  <svg viewBox="0 0 12 12" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    <rect x="5" y="0" width="2" height="1" fill="#dc2626" />
    <rect x="4" y="1" width="1" height="1" fill="#dc2626" />
    <rect x="4" y="2" width="4" height="1" fill="#3b1302" />
    <rect x="3" y="3" width="1" height="4" fill="#3b1302" />
    <rect x="8" y="3" width="1" height="3" fill="#3b1302" />
    <rect x="2" y="6" width="2" height="4" fill="#3b1302" />
    <rect x="8" y="6" width="2" height="3" fill="#3b1302" />
    <rect x="3" y="9" width="6" height="1" fill="#3b1302" />
    {/* Body feathers */}
    <rect x="4" y="3" width="4" height="3" fill="#f59e0b" />
    <rect x="3" y="6" width="5" height="3" fill="#d97706" />
    <rect x="6" y="4" width="1" height="1" fill="#0f172a" />
    <rect x="8" y="4" width="2" height="1" fill="#ea580c" />
    <rect x="4" y="10" width="1" height="2" fill="#ea580c" />
    <rect x="7" y="10" width="1" height="2" fill="#ea580c" />
  </svg>
);

// 3. Pixel Rooster (Adult rooster with tall red comb & green sickle tail)
export const PixelRooster: React.FC<PixelIconProps> = ({ className = 'w-4 h-4', size }) => (
  <svg viewBox="0 0 12 12" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    {/* Comb points */}
    <rect x="4" y="0" width="1" height="2" fill="#dc2626" />
    <rect x="6" y="0" width="1" height="2" fill="#dc2626" />
    <rect x="8" y="1" width="1" height="1" fill="#dc2626" />
    {/* Head & neck */}
    <rect x="4" y="2" width="4" height="3" fill="#f59e0b" />
    <rect x="6" y="3" width="1" height="1" fill="#0f172a" />
    {/* Yellow beak & Red wattle */}
    <rect x="8" y="3" width="2" height="1" fill="#facc15" />
    <rect x="7" y="5" width="1" height="2" fill="#dc2626" />
    {/* Body */}
    <rect x="3" y="5" width="5" height="4" fill="#b45309" />
    {/* Tail Sickle Feathers (Emerald) */}
    <rect x="1" y="2" width="2" height="4" fill="#047857" />
    <rect x="2" y="3" width="1" height="4" fill="#10b981" />
    {/* Legs */}
    <rect x="4" y="9" width="1" height="3" fill="#d97706" />
    <rect x="6" y="9" width="1" height="3" fill="#d97706" />
  </svg>
);

// 4. Pixel Hen (Plump warm hen with rose comb)
export const PixelHen: React.FC<PixelIconProps> = ({ className = 'w-4 h-4', size }) => (
  <svg viewBox="0 0 12 12" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    {/* Rose comb */}
    <rect x="5" y="1" width="2" height="1" fill="#e11d48" />
    {/* Head & body */}
    <rect x="4" y="2" width="4" height="3" fill="#fde68a" />
    <rect x="6" y="3" width="1" height="1" fill="#0f172a" />
    <rect x="8" y="3" width="2" height="1" fill="#f59e0b" />
    <rect x="2" y="5" width="7" height="4" fill="#d97706" />
    <rect x="3" y="6" width="5" height="2" fill="#fed7aa" />
    {/* Fan tail */}
    <rect x="1" y="4" width="2" height="3" fill="#92400e" />
    {/* Legs */}
    <rect x="4" y="9" width="1" height="3" fill="#d97706" />
    <rect x="6" y="9" width="1" height="3" fill="#d97706" />
  </svg>
);

// 5. Pixel Crown (Golden monarch crown)
export const PixelCrown: React.FC<PixelIconProps> = ({ className = 'w-4 h-4', size }) => (
  <svg viewBox="0 0 12 12" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    {/* 3 Crown peaks */}
    <rect x="1" y="3" width="2" height="5" fill="#facc15" />
    <rect x="5" y="1" width="2" height="7" fill="#facc15" />
    <rect x="9" y="3" width="2" height="5" fill="#facc15" />
    {/* Jewels */}
    <rect x="1" y="2" width="2" height="1" fill="#dc2626" />
    <rect x="5" y="0" width="2" height="1" fill="#38bdf8" />
    <rect x="9" y="2" width="2" height="1" fill="#dc2626" />
    {/* Base rim */}
    <rect x="1" y="8" width="10" height="3" fill="#d97706" />
    <rect x="2" y="9" width="2" height="1" fill="#ffffff" />
    <rect x="5" y="9" width="2" height="1" fill="#dc2626" />
    <rect x="8" y="9" width="2" height="1" fill="#ffffff" />
  </svg>
);

// 6. Pixel Bell (Golden shop/alarm bell)
export const PixelBell: React.FC<PixelIconProps> = ({ className = 'w-4 h-4', size }) => (
  <svg viewBox="0 0 12 12" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    <rect x="5" y="1" width="2" height="1" fill="#fde047" />
    <rect x="4" y="2" width="4" height="2" fill="#facc15" />
    <rect x="3" y="4" width="6" height="4" fill="#facc15" />
    <rect x="2" y="8" width="8" height="2" fill="#eab308" />
    <rect x="5" y="10" width="2" height="2" fill="#ca8a04" />
  </svg>
);

// 7. Pixel Lock (Padlock with shackle & keyhole)
export const PixelLock: React.FC<PixelIconProps> = ({ className = 'w-4 h-4', size }) => (
  <svg viewBox="0 0 12 12" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    {/* Shackle */}
    <rect x="4" y="1" width="4" height="1" fill="#94a3b8" />
    <rect x="3" y="2" width="2" height="3" fill="#94a3b8" />
    <rect x="7" y="2" width="2" height="3" fill="#94a3b8" />
    {/* Body */}
    <rect x="2" y="5" width="8" height="6" fill="#f59e0b" />
    <rect x="3" y="6" width="6" height="4" fill="#fbbf24" />
    {/* Keyhole */}
    <rect x="5" y="7" width="2" height="2" fill="#0f172a" />
    <rect x="5.5" y="9" width="1" height="1" fill="#0f172a" />
  </svg>
);

// 8. Pixel Secret (Purple secret mystery badge)
export const PixelSecret: React.FC<PixelIconProps> = ({ className = 'w-4 h-4', size }) => (
  <svg viewBox="0 0 12 12" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    <rect x="2" y="1" width="8" height="10" fill="#581c87" />
    <rect x="3" y="2" width="6" height="8" fill="#7e22ce" />
    {/* Question mark ? */}
    <rect x="4" y="3" width="4" height="1" fill="#fde047" />
    <rect x="7" y="4" width="1" height="2" fill="#fde047" />
    <rect x="5" y="5" width="2" height="1" fill="#fde047" />
    <rect x="5" y="6" width="1" height="1" fill="#fde047" />
    <rect x="5" y="8" width="1" height="1" fill="#fde047" />
  </svg>
);

// 9. Pixel Corn (Golden ear of corn with green husks)
export const PixelCorn: React.FC<PixelIconProps> = ({ className = 'w-4 h-4', size }) => (
  <svg viewBox="0 0 12 12" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    <rect x="5" y="1" width="3" height="1" fill="#facc15" />
    <rect x="4" y="2" width="4" height="6" fill="#facc15" />
    <rect x="5" y="3" width="1" height="4" fill="#fef08a" />
    <rect x="6" y="4" width="1" height="3" fill="#d97706" />
    {/* Green husks */}
    <rect x="2" y="6" width="2" height="4" fill="#15803d" />
    <rect x="8" y="6" width="2" height="4" fill="#16a34a" />
    <rect x="4" y="8" width="4" height="2" fill="#15803d" />
    <rect x="5" y="10" width="2" height="2" fill="#14532d" />
  </svg>
);

// 10. Pixel Fox (Sly orange fox)
export const PixelFox: React.FC<PixelIconProps> = ({ className = 'w-4 h-4', size }) => (
  <svg viewBox="0 0 12 12" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    <rect x="1" y="1" width="2" height="3" fill="#ea580c" />
    <rect x="9" y="1" width="2" height="3" fill="#ea580c" />
    <rect x="3" y="3" width="6" height="6" fill="#ea580c" />
    <rect x="2" y="6" width="2" height="3" fill="#ffffff" />
    <rect x="8" y="6" width="2" height="3" fill="#ffffff" />
    <rect x="4" y="5" width="1" height="1" fill="#0f172a" />
    <rect x="7" y="5" width="1" height="1" fill="#0f172a" />
    <rect x="5" y="8" width="2" height="1" fill="#0f172a" />
  </svg>
);

// 11. Pixel Wolf (Menacing grey wolf)
export const PixelWolf: React.FC<PixelIconProps> = ({ className = 'w-4 h-4', size }) => (
  <svg viewBox="0 0 12 12" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    <rect x="1" y="1" width="2" height="3" fill="#475569" />
    <rect x="9" y="1" width="2" height="3" fill="#475569" />
    <rect x="3" y="3" width="6" height="6" fill="#64748b" />
    <rect x="4" y="5" width="1" height="1" fill="#ef4444" />
    <rect x="7" y="5" width="1" height="1" fill="#ef4444" />
    <rect x="5" y="7" width="2" height="1" fill="#1e293b" />
  </svg>
);

// 12. Pixel Shield (Medieval knight shield)
export const PixelShield: React.FC<PixelIconProps> = ({ className = 'w-4 h-4', size }) => (
  <svg viewBox="0 0 12 12" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    <rect x="2" y="1" width="8" height="6" fill="#0284c7" />
    <rect x="3" y="7" width="6" height="3" fill="#0284c7" />
    <rect x="5" y="10" width="2" height="1" fill="#0284c7" />
    {/* Golden cross */}
    <rect x="5" y="2" width="2" height="7" fill="#facc15" />
    <rect x="3" y="4" width="6" height="2" fill="#facc15" />
  </svg>
);

// 13. Pixel Sword (Steel broadsword)
export const PixelSword: React.FC<PixelIconProps> = ({ className = 'w-4 h-4', size }) => (
  <svg viewBox="0 0 12 12" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    <rect x="9" y="1" width="2" height="2" fill="#e2e8f0" />
    <rect x="7" y="3" width="2" height="2" fill="#e2e8f0" />
    <rect x="5" y="5" width="2" height="2" fill="#94a3b8" />
    {/* Crossguard */}
    <rect x="3" y="6" width="2" height="1" fill="#f59e0b" />
    <rect x="6" y="3" width="1" height="2" fill="#f59e0b" />
    <rect x="3" y="7" width="2" height="2" fill="#78350f" />
    <rect x="1" y="9" width="2" height="2" fill="#f59e0b" />
  </svg>
);

// 14. Pixel Diamond (Crystalline diamond)
export const PixelDiamond: React.FC<PixelIconProps> = ({ className = 'w-4 h-4', size }) => (
  <svg viewBox="0 0 12 12" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    <rect x="4" y="1" width="4" height="2" fill="#38bdf8" />
    <rect x="2" y="3" width="8" height="3" fill="#0284c7" />
    <rect x="3" y="6" width="6" height="3" fill="#0369a1" />
    <rect x="5" y="9" width="2" height="2" fill="#075985" />
    {/* Shiny highlight */}
    <rect x="5" y="2" width="2" height="2" fill="#ffffff" />
  </svg>
);

// 15. Pixel Dragon (Cockatrice / Dragon head)
export const PixelDragon: React.FC<PixelIconProps> = ({ className = 'w-4 h-4', size }) => (
  <svg viewBox="0 0 12 12" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    <rect x="2" y="1" width="3" height="3" fill="#dc2626" />
    <rect x="6" y="2" width="4" height="5" fill="#b91c1c" />
    <rect x="8" y="4" width="3" height="2" fill="#ea580c" />
    <rect x="7" y="3" width="1" height="1" fill="#facc15" />
    <rect x="3" y="5" width="5" height="4" fill="#991b1b" />
  </svg>
);

// 16. Pixel Trophy (Victory cup)
export const PixelTrophy: React.FC<PixelIconProps> = ({ className = 'w-4 h-4', size }) => (
  <svg viewBox="0 0 12 12" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    <rect x="3" y="1" width="6" height="5" fill="#facc15" />
    <rect x="2" y="2" width="1" height="3" fill="#f59e0b" />
    <rect x="9" y="2" width="1" height="3" fill="#f59e0b" />
    <rect x="5" y="6" width="2" height="3" fill="#d97706" />
    <rect x="3" y="9" width="6" height="2" fill="#78350f" />
    <rect x="4" y="2" width="1" height="3" fill="#ffffff" />
  </svg>
);

// 17. Pixel Coop (Starting farm coop)
export const PixelCoop: React.FC<PixelIconProps> = ({ className = 'w-4 h-4', size }) => (
  <svg viewBox="0 0 12 12" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    {/* Red barn roof */}
    <rect x="5" y="1" width="2" height="1" fill="#dc2626" />
    <rect x="3" y="2" width="6" height="2" fill="#dc2626" />
    <rect x="1" y="4" width="10" height="1" fill="#b91c1c" />
    {/* Wood walls */}
    <rect x="2" y="5" width="8" height="5" fill="#78350f" />
    {/* Door */}
    <rect x="5" y="7" width="2" height="3" fill="#fef08a" />
  </svg>
);

// 18. Pixel Coins (Detailed 16x16 Golden Pellet Coin with embossed chicken feed pellet in center)
export const PixelCoins: React.FC<PixelIconProps> = ({ className = 'w-4 h-4', size }) => (
  <svg viewBox="0 0 16 16" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    {/* Crisp ink outline */}
    <rect x="5" y="0" width="6" height="1" fill="#2a0f02" />
    <rect x="3" y="1" width="2" height="1" fill="#2a0f02" />
    <rect x="11" y="1" width="2" height="1" fill="#2a0f02" />
    <rect x="2" y="2" width="1" height="1" fill="#2a0f02" />
    <rect x="13" y="2" width="1" height="1" fill="#2a0f02" />
    <rect x="1" y="3" width="1" height="2" fill="#2a0f02" />
    <rect x="14" y="3" width="1" height="2" fill="#2a0f02" />
    <rect x="0" y="5" width="1" height="6" fill="#2a0f02" />
    <rect x="15" y="5" width="1" height="6" fill="#2a0f02" />
    <rect x="1" y="11" width="1" height="2" fill="#2a0f02" />
    <rect x="14" y="11" width="1" height="2" fill="#2a0f02" />
    <rect x="2" y="13" width="1" height="1" fill="#2a0f02" />
    <rect x="13" y="13" width="1" height="1" fill="#2a0f02" />
    <rect x="3" y="14" width="2" height="1" fill="#2a0f02" />
    <rect x="11" y="14" width="2" height="1" fill="#2a0f02" />
    <rect x="5" y="15" width="6" height="1" fill="#2a0f02" />

    {/* Outer warm gold bevel */}
    <rect x="5" y="1" width="6" height="14" fill="#eab308" />
    <rect x="3" y="2" width="10" height="12" fill="#eab308" />
    <rect x="2" y="3" width="12" height="10" fill="#eab308" />
    <rect x="1" y="5" width="14" height="6" fill="#eab308" />

    {/* Inner bright gold face & amber shade rim */}
    <rect x="5" y="2" width="6" height="12" fill="#facc15" />
    <rect x="3" y="3" width="10" height="10" fill="#facc15" />
    <rect x="2" y="5" width="12" height="6" fill="#facc15" />
    <rect x="5" y="13" width="6" height="1" fill="#b45309" />
    <rect x="11" y="12" width="2" height="1" fill="#b45309" />
    <rect x="13" y="6" width="1" height="5" fill="#b45309" />

    {/* Top-left bright specular shine */}
    <rect x="5" y="1" width="4" height="1" fill="#fef08a" />
    <rect x="3" y="2" width="3" height="1" fill="#fef08a" />
    <rect x="2" y="3" width="2" height="2" fill="#fef08a" />
    <rect x="3" y="3" width="1" height="1" fill="#ffffff" />

    {/* Embossed recessed ring */}
    <rect x="5" y="3" width="6" height="1" fill="#ca8a04" />
    <rect x="4" y="4" width="1" height="8" fill="#ca8a04" />
    <rect x="11" y="4" width="1" height="8" fill="#fde047" />
    <rect x="5" y="12" width="6" height="1" fill="#fde047" />

    {/* Unmistakable diagonal toasted chicken feed pellet in the center */}
    <rect x="7" y="4" width="3" height="1" fill="#451a03" />
    <rect x="6" y="5" width="5" height="2" fill="#451a03" />
    <rect x="5" y="7" width="6" height="2" fill="#451a03" />
    <rect x="5" y="9" width="5" height="2" fill="#451a03" />
    <rect x="6" y="11" width="3" height="1" fill="#451a03" />
    <rect x="7" y="5" width="3" height="1" fill="#92400e" />
    <rect x="6" y="6" width="4" height="3" fill="#92400e" />
    <rect x="6" y="9" width="3" height="2" fill="#78350f" />
    <rect x="7" y="5" width="2" height="1" fill="#d97706" />
    <rect x="6" y="6" width="2" height="2" fill="#d97706" />
    <rect x="7" y="6" width="1" height="1" fill="#fde68a" />
    <rect x="8" y="8" width="1" height="1" fill="#b45309" />
  </svg>
);
export const PixelPelletCoin = PixelCoins;

// 19. Pixel Lightning (Electric bolt)
export const PixelLightning: React.FC<PixelIconProps> = ({ className = 'w-4 h-4', size }) => (
  <svg viewBox="0 0 12 12" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    <rect x="6" y="0" width="3" height="3" fill="#facc15" />
    <rect x="4" y="3" width="4" height="2" fill="#facc15" />
    <rect x="2" y="5" width="7" height="2" fill="#fde047" />
    <rect x="4" y="7" width="3" height="2" fill="#facc15" />
    <rect x="3" y="9" width="2" height="3" fill="#eab308" />
  </svg>
);

// 20. Pixel Snowflake (Winter frost)
export const PixelSnowflake: React.FC<PixelIconProps> = ({ className = 'w-4 h-4', size }) => (
  <svg viewBox="0 0 12 12" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    <rect x="5" y="1" width="2" height="10" fill="#38bdf8" />
    <rect x="1" y="5" width="10" height="2" fill="#38bdf8" />
    <rect x="3" y="3" width="2" height="2" fill="#7dd3fc" />
    <rect x="7" y="3" width="2" height="2" fill="#7dd3fc" />
    <rect x="3" y="7" width="2" height="2" fill="#7dd3fc" />
    <rect x="7" y="7" width="2" height="2" fill="#7dd3fc" />
  </svg>
);

// 21. Pixel Totem (Ancient Mayan stone boulder/ruin)
export const PixelTotem: React.FC<PixelIconProps> = ({ className = 'w-4 h-4', size }) => (
  <svg viewBox="0 0 12 12" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    <rect x="3" y="1" width="6" height="10" fill="#475569" />
    <rect x="4" y="3" width="1" height="2" fill="#94a3b8" />
    <rect x="7" y="3" width="1" height="2" fill="#94a3b8" />
    <rect x="4" y="7" width="4" height="1" fill="#1e293b" />
  </svg>
);

// 22. Pixel Shop (Emporium awning)
export const PixelShop: React.FC<PixelIconProps> = ({ className = 'w-4 h-4', size }) => (
  <svg viewBox="0 0 12 12" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    {/* Striped awning */}
    <rect x="1" y="2" width="2" height="4" fill="#dc2626" />
    <rect x="3" y="2" width="2" height="4" fill="#ffffff" />
    <rect x="5" y="2" width="2" height="4" fill="#dc2626" />
    <rect x="7" y="2" width="2" height="4" fill="#ffffff" />
    <rect x="9" y="2" width="2" height="4" fill="#dc2626" />
    {/* Counter */}
    <rect x="2" y="6" width="8" height="5" fill="#78350f" />
    <rect x="4" y="7" width="4" height="2" fill="#facc15" />
  </svg>
);

// 23. Pixel Sparkles (Star glimmer)
export const PixelSparkles: React.FC<PixelIconProps> = ({ className = 'w-4 h-4', size }) => (
  <svg viewBox="0 0 12 12" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    <rect x="5" y="1" width="2" height="6" fill="#facc15" />
    <rect x="3" y="3" width="6" height="2" fill="#facc15" />
    <rect x="5" y="3" width="2" height="2" fill="#ffffff" />
    <rect x="9" y="8" width="2" height="2" fill="#fef08a" />
  </svg>
);

// 24. Pixel Checkmark (Green verified tick)
export const PixelCheck: React.FC<PixelIconProps> = ({ className = 'w-4 h-4', size }) => (
  <svg viewBox="0 0 10 10" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    <rect x="7" y="1" width="2" height="2" fill="#10b981" />
    <rect x="6" y="3" width="2" height="2" fill="#10b981" />
    <rect x="5" y="5" width="2" height="2" fill="#10b981" />
    <rect x="3" y="5" width="2" height="2" fill="#10b981" />
    <rect x="1" y="4" width="2" height="2" fill="#10b981" />
  </svg>
);

// 25. Pixel Speed Demon (Crimson-and-gold winged lightning crest for sub-180s Boss Rush)
export const PixelSpeedDemon: React.FC<PixelIconProps> = ({ className = 'w-4 h-4', size }) => (
  <svg viewBox="0 0 12 12" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    {/* Crimson speed wings */}
    <rect x="0" y="3" width="3" height="2" fill="#e11d48" />
    <rect x="1" y="5" width="2" height="2" fill="#be123c" />
    <rect x="9" y="3" width="3" height="2" fill="#e11d48" />
    <rect x="9" y="5" width="2" height="2" fill="#be123c" />
    {/* Flame aura accents */}
    <rect x="4" y="0" width="1" height="2" fill="#fb7185" />
    <rect x="9" y="1" width="1" height="2" fill="#f97316" />
    {/* Blazing golden lightning bolt */}
    <rect x="6" y="0" width="3" height="3" fill="#fde047" />
    <rect x="4" y="3" width="4" height="2" fill="#facc15" />
    <rect x="3" y="5" width="6" height="2" fill="#fef08a" />
    <rect x="5" y="7" width="3" height="2" fill="#f97316" />
    <rect x="4" y="9" width="2" height="3" fill="#ea580c" />
    {/* Core flash pixel */}
    <rect x="5" y="5" width="2" height="1" fill="#ffffff" />
  </svg>
);

// Master Pixel Icon Resolver (replaces any emoji string with matching pixel SVG!)
export const PixelQuestIcon: React.FC<{ name: string; className?: string; size?: number }> = ({ name, className = 'w-5 h-5', size }) => {
  switch (name) {
    case 'chick':
    case 'baby':
    case '🐣':
      return <PixelChick className={className} size={size} />;
    case 'juvenile':
    case '🐥':
      return <PixelJuvenile className={className} size={size} />;
    case 'rooster':
    case 'teen':
    case '🐓':
      return <PixelRooster className={className} size={size} />;
    case 'hen':
      return <PixelHen className={className} size={size} />;
    case 'crown':
    case 'adult':
    case '👑':
      return <PixelCrown className={className} size={size} />;
    case 'corn':
    case '🌽':
      return <PixelCorn className={className} size={size} />;
    case 'fox':
    case '🦊':
      return <PixelFox className={className} size={size} />;
    case 'shield':
    case '🛡️':
    case '🔰':
      return <PixelShield className={className} size={size} />;
    case 'sword':
    case '⚔️':
      return <PixelSword className={className} size={size} />;
    case 'diamond':
    case '💎':
      return <PixelDiamond className={className} size={size} />;
    case 'dragon':
    case '🐉':
      return <PixelDragon className={className} size={size} />;
    case 'trophy':
    case '🏆':
      return <PixelTrophy className={className} size={size} />;
    case 'coop':
    case '🏡':
      return <PixelCoop className={className} size={size} />;
    case 'money':
    case '💰':
      return <PixelCoins className={className} size={size} />;
    case 'lightning':
    case '⚡':
      return <PixelLightning className={className} size={size} />;
    case 'snowflake':
    case '❄️':
      return <PixelSnowflake className={className} size={size} />;
    case 'totem':
    case '🗿':
      return <PixelTotem className={className} size={size} />;
    case 'shop':
    case '🏪':
      return <PixelShop className={className} size={size} />;
    case 'wolf':
    case '🐺':
      return <PixelWolf className={className} size={size} />;
    case 'sparkles':
    case '✨':
      return <PixelSparkles className={className} size={size} />;
    case 'lock':
    case '🔒':
      return <PixelLock className={className} size={size} />;
    case 'secret':
    case '🤫':
      return <PixelSecret className={className} size={size} />;
    case 'speed_demon':
      return <PixelSpeedDemon className={className} size={size} />;
    case 'skull':
      return (
        <svg viewBox="0 0 16 16" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
          <rect x="4" y="2" width="8" height="2" fill="#0f172a" />
          <rect x="2" y="4" width="12" height="6" fill="#0f172a" />
          <rect x="4" y="10" width="8" height="4" fill="#0f172a" />
          <rect x="4" y="3" width="8" height="2" fill="#e2e8f0" />
          <rect x="3" y="4" width="10" height="5" fill="#f8fafc" />
          <rect x="5" y="9" width="6" height="4" fill="#e2e8f0" />
          <rect x="4" y="5" width="3" height="3" fill="#0f172a" />
          <rect x="9" y="5" width="3" height="3" fill="#0f172a" />
          <rect x="7" y="8" width="2" height="2" fill="#334155" />
          <rect x="6" y="11" width="1" height="2" fill="#0f172a" />
          <rect x="9" y="11" width="1" height="2" fill="#0f172a" />
        </svg>
      );
    default:
      return <PixelChick className={className} size={size} />;
  }
};

// ═══════════════════════════════════════════════════════════════════
// HANDCRAFTED 8-BIT GAME CONTROL & HUD BUTTON ICONS
// ═══════════════════════════════════════════════════════════════════

// 26. Pixel Peck Icon (Crisp golden chicken beak striking forward + impact star)
export const PixelPeckIcon: React.FC<PixelIconProps> = ({ className = 'w-6 h-6', size }) => (
  <svg viewBox="0 0 16 16" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    {/* Dark pixel outline */}
    <rect x="1" y="4" width="6" height="8" fill="#1e0a02" />
    <rect x="7" y="5" width="4" height="6" fill="#1e0a02" />
    <rect x="11" y="6" width="2" height="4" fill="#1e0a02" />
    {/* Upper golden-orange beak */}
    <rect x="2" y="5" width="5" height="3" fill="#f59e0b" />
    <rect x="7" y="6" width="4" height="2" fill="#f59e0b" />
    <rect x="11" y="7" width="1" height="1" fill="#facc15" />
    {/* Bright specular top highlight */}
    <rect x="2" y="5" width="4" height="1" fill="#fef08a" />
    <rect x="7" y="6" width="2" height="1" fill="#fef08a" />
    {/* Lower mandible */}
    <rect x="2" y="8" width="5" height="3" fill="#c2410c" />
    <rect x="7" y="8" width="3" height="2" fill="#ea580c" />
    {/* Beak nostril */}
    <rect x="4" y="6" width="1" height="1" fill="#451a03" />
    {/* Crisp 8-bit peck impact spark */}
    <rect x="13" y="3" width="2" height="2" fill="#fef08a" />
    <rect x="14" y="7" width="2" height="2" fill="#ffffff" />
    <rect x="13" y="11" width="2" height="2" fill="#facc15" />
  </svg>
);

// 27. Pixel Bite Icon (Fierce Teen/Adult serrated chomp jaws with crimson snap!)
export const PixelBiteIcon: React.FC<PixelIconProps> = ({ className = 'w-6 h-6', size }) => (
  <svg viewBox="0 0 16 16" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    {/* Upper jaw silhouette */}
    <rect x="1" y="1" width="13" height="4" fill="#090d16" />
    <rect x="2" y="2" width="11" height="2" fill="#f59e0b" />
    <rect x="3" y="2" width="8" height="1" fill="#fef08a" />
    {/* Upper fierce chomp teeth / serrations */}
    <rect x="3" y="4" width="2" height="3" fill="#ffffff" />
    <rect x="7" y="4" width="2" height="4" fill="#ffffff" />
    <rect x="11" y="4" width="2" height="3" fill="#ffffff" />
    {/* Lower jaw silhouette */}
    <rect x="1" y="11" width="13" height="4" fill="#090d16" />
    <rect x="2" y="12" width="11" height="2" fill="#ea580c" />
    <rect x="3" y="13" width="8" height="1" fill="#c2410c" />
    {/* Lower fierce chomp teeth */}
    <rect x="5" y="9" width="2" height="3" fill="#ffffff" />
    <rect x="9" y="8" width="2" height="4" fill="#ffffff" />
    {/* Crimson snap energy center */}
    <rect x="13" y="6" width="2" height="4" fill="#ef4444" />
    <rect x="14" y="7" width="2" height="2" fill="#fef08a" />
  </svg>
);

// 28. Pixel Axe Icon (Woodcutter's steel axe for Peckerin Coast)
export const PixelAxeIcon: React.FC<PixelIconProps> = ({ className = 'w-6 h-6', size }) => (
  <svg viewBox="0 0 16 16" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    {/* Wooden handle */}
    <rect x="6" y="2" width="3" height="13" fill="#451a03" />
    <rect x="7" y="3" width="1" height="11" fill="#b45309" />
    {/* Steel axe blade */}
    <rect x="8" y="2" width="6" height="6" fill="#0f172a" />
    <rect x="9" y="3" width="4" height="4" fill="#94a3b8" />
    <rect x="12" y="3" width="2" height="4" fill="#f8fafc" />
    <rect x="4" y="3" width="2" height="3" fill="#475569" />
  </svg>
);

// 29. Pixel Directional Arrows (Chunky outlined 8-bit cabinet arrows)
export const PixelArrowLeft: React.FC<PixelIconProps> = ({ className = 'w-7 h-7', size }) => (
  <svg viewBox="0 0 16 16" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    <rect x="6" y="2" width="3" height="12" fill="currentColor" />
    <rect x="4" y="4" width="2" height="8" fill="currentColor" />
    <rect x="2" y="6" width="2" height="4" fill="currentColor" />
    <rect x="9" y="6" width="5" height="4" fill="currentColor" />
    <rect x="6" y="3" width="2" height="2" fill="rgba(255,255,255,0.45)" />
    <rect x="9" y="6" width="4" height="1" fill="rgba(255,255,255,0.45)" />
  </svg>
);

export const PixelArrowRight: React.FC<PixelIconProps> = ({ className = 'w-7 h-7', size }) => (
  <svg viewBox="0 0 16 16" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    <rect x="7" y="2" width="3" height="12" fill="currentColor" />
    <rect x="10" y="4" width="2" height="8" fill="currentColor" />
    <rect x="12" y="6" width="2" height="4" fill="currentColor" />
    <rect x="2" y="6" width="5" height="4" fill="currentColor" />
    <rect x="8" y="3" width="2" height="2" fill="rgba(255,255,255,0.45)" />
    <rect x="3" y="6" width="4" height="1" fill="rgba(255,255,255,0.45)" />
  </svg>
);

export const PixelArrowUp: React.FC<PixelIconProps> = ({ className = 'w-7 h-7', size }) => (
  <svg viewBox="0 0 16 16" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    <rect x="6" y="2" width="4" height="2" fill="currentColor" />
    <rect x="4" y="4" width="8" height="2" fill="currentColor" />
    <rect x="2" y="6" width="12" height="3" fill="currentColor" />
    <rect x="6" y="9" width="4" height="5" fill="currentColor" />
    <rect x="6" y="2" width="2" height="2" fill="rgba(255,255,255,0.45)" />
    <rect x="4" y="4" width="3" height="1" fill="rgba(255,255,255,0.45)" />
  </svg>
);

export const PixelArrowDown: React.FC<PixelIconProps> = ({ className = 'w-7 h-7', size }) => (
  <svg viewBox="0 0 16 16" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    <rect x="6" y="2" width="4" height="5" fill="currentColor" />
    <rect x="2" y="7" width="12" height="3" fill="currentColor" />
    <rect x="4" y="10" width="8" height="2" fill="currentColor" />
    <rect x="6" y="12" width="4" height="2" fill="currentColor" />
    <rect x="6" y="2" width="2" height="4" fill="rgba(255,255,255,0.4)" />
  </svg>
);

// 30. Pixel Audio / Music / Pause / Home / Eye / Fullscreen / Gamepad / Smile / Logout Icons
export const PixelSpeakerIcon: React.FC<PixelIconProps> = ({ className = 'w-4 h-4', size }) => (
  <svg viewBox="0 0 14 14" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    <rect x="2" y="5" width="3" height="4" fill="currentColor" />
    <rect x="5" y="4" width="2" height="6" fill="currentColor" />
    <rect x="7" y="2" width="2" height="10" fill="currentColor" />
    <rect x="10" y="4" width="1" height="6" fill="#fde047" />
    <rect x="12" y="3" width="1" height="8" fill="#fde047" />
  </svg>
);

export const PixelSpeakerMuteIcon: React.FC<PixelIconProps> = ({ className = 'w-4 h-4', size }) => (
  <svg viewBox="0 0 14 14" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    <rect x="2" y="5" width="3" height="4" fill="currentColor" />
    <rect x="5" y="4" width="2" height="6" fill="currentColor" />
    <rect x="7" y="2" width="2" height="10" fill="currentColor" />
    <rect x="10" y="4" width="1" height="2" fill="#f87171" />
    <rect x="11" y="6" width="1" height="2" fill="#f87171" />
    <rect x="12" y="8" width="1" height="2" fill="#f87171" />
    <rect x="12" y="4" width="1" height="2" fill="#f87171" />
    <rect x="10" y="8" width="1" height="2" fill="#f87171" />
  </svg>
);

export const PixelMusicIcon: React.FC<PixelIconProps> = ({ className = 'w-4 h-4', size }) => (
  <svg viewBox="0 0 14 14" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    <rect x="5" y="2" width="7" height="2" fill="currentColor" />
    <rect x="5" y="4" width="2" height="6" fill="currentColor" />
    <rect x="10" y="4" width="2" height="5" fill="currentColor" />
    <rect x="2" y="9" width="5" height="3" fill="currentColor" />
    <rect x="7" y="8" width="5" height="3" fill="currentColor" />
  </svg>
);

export const PixelPauseIcon: React.FC<PixelIconProps> = ({ className = 'w-4 h-4', size }) => (
  <svg viewBox="0 0 12 12" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    <rect x="2" y="2" width="3" height="8" fill="currentColor" />
    <rect x="7" y="2" width="3" height="8" fill="currentColor" />
  </svg>
);

export const PixelHomeIcon: React.FC<PixelIconProps> = ({ className = 'w-4 h-4', size }) => (
  <svg viewBox="0 0 14 14" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    <rect x="6" y="1" width="2" height="2" fill="currentColor" />
    <rect x="4" y="3" width="6" height="2" fill="currentColor" />
    <rect x="2" y="5" width="10" height="2" fill="currentColor" />
    <rect x="3" y="7" width="8" height="5" fill="currentColor" />
    <rect x="6" y="9" width="2" height="3" fill="#0f172a" />
  </svg>
);

export const PixelGamepadIcon: React.FC<PixelIconProps> = ({ className = 'w-4 h-4', size }) => (
  <svg viewBox="0 0 14 14" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    <rect x="2" y="4" width="10" height="6" fill="currentColor" />
    <rect x="1" y="5" width="12" height="4" fill="currentColor" />
    <rect x="3" y="6" width="3" height="1" fill="#0f172a" />
    <rect x="4" y="5" width="1" height="3" fill="#0f172a" />
    <rect x="9" y="5" width="1" height="1" fill="#ef4444" />
    <rect x="10" y="7" width="1" height="1" fill="#facc15" />
  </svg>
);

export const PixelFullscreenIcon: React.FC<PixelIconProps> = ({ className = 'w-4 h-4', size }) => (
  <svg viewBox="0 0 12 12" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    <rect x="1" y="1" width="4" height="2" fill="currentColor" />
    <rect x="1" y="1" width="2" height="4" fill="currentColor" />
    <rect x="7" y="1" width="4" height="2" fill="currentColor" />
    <rect x="9" y="1" width="2" height="4" fill="currentColor" />
    <rect x="1" y="7" width="2" height="4" fill="currentColor" />
    <rect x="1" y="9" width="4" height="2" fill="currentColor" />
    <rect x="9" y="7" width="2" height="4" fill="currentColor" />
    <rect x="7" y="9" width="4" height="2" fill="currentColor" />
  </svg>
);

export const PixelExitFullscreenIcon: React.FC<PixelIconProps> = ({ className = 'w-4 h-4', size }) => (
  <svg viewBox="0 0 12 12" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    <rect x="3" y="1" width="2" height="4" fill="currentColor" />
    <rect x="1" y="3" width="4" height="2" fill="currentColor" />
    <rect x="7" y="1" width="2" height="4" fill="currentColor" />
    <rect x="7" y="3" width="4" height="2" fill="currentColor" />
    <rect x="1" y="7" width="4" height="2" fill="currentColor" />
    <rect x="3" y="7" width="2" height="4" fill="currentColor" />
    <rect x="7" y="7" width="4" height="2" fill="currentColor" />
    <rect x="7" y="7" width="2" height="4" fill="currentColor" />
  </svg>
);

export const PixelEyeIcon: React.FC<PixelIconProps> = ({ className = 'w-4 h-4', size }) => (
  <svg viewBox="0 0 14 14" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    <rect x="4" y="4" width="6" height="6" fill="currentColor" />
    <rect x="2" y="5" width="10" height="4" fill="currentColor" />
    <rect x="1" y="6" width="12" height="2" fill="currentColor" />
    <rect x="6" y="6" width="2" height="2" fill="#0f172a" />
  </svg>
);

export const PixelEyeOffIcon: React.FC<PixelIconProps> = ({ className = 'w-4 h-4', size }) => (
  <svg viewBox="0 0 14 14" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    <rect x="3" y="5" width="8" height="4" fill="currentColor" opacity="0.6" />
    <rect x="2" y="2" width="2" height="2" fill="#f87171" />
    <rect x="4" y="4" width="2" height="2" fill="#f87171" />
    <rect x="6" y="6" width="2" height="2" fill="#f87171" />
    <rect x="8" y="8" width="2" height="2" fill="#f87171" />
    <rect x="10" y="10" width="2" height="2" fill="#f87171" />
  </svg>
);

export const PixelSmileIcon: React.FC<PixelIconProps> = ({ className = 'w-4 h-4', size }) => (
  <svg viewBox="0 0 14 14" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    <rect x="3" y="2" width="8" height="10" fill="currentColor" />
    <rect x="2" y="3" width="10" height="8" fill="currentColor" />
    <rect x="4" y="5" width="2" height="2" fill="#0f172a" />
    <rect x="8" y="5" width="2" height="2" fill="#0f172a" />
    <rect x="4" y="8" width="1" height="1" fill="#0f172a" />
    <rect x="5" y="9" width="4" height="1" fill="#0f172a" />
    <rect x="9" y="8" width="1" height="1" fill="#0f172a" />
  </svg>
);

export const PixelLogOutIcon: React.FC<PixelIconProps> = ({ className = 'w-4 h-4', size }) => (
  <svg viewBox="0 0 14 14" className={className} style={{ width: size, height: size, shapeRendering: 'crispEdges' }}>
    <rect x="2" y="2" width="5" height="2" fill="currentColor" />
    <rect x="2" y="2" width="2" height="10" fill="currentColor" />
    <rect x="2" y="10" width="5" height="2" fill="currentColor" />
    <rect x="6" y="6" width="5" height="2" fill="#f87171" />
    <rect x="9" y="4" width="2" height="6" fill="#f87171" />
    <rect x="11" y="6" width="2" height="2" fill="#f87171" />
  </svg>
);

