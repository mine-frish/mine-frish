import { cn } from "@/lib/utils";

export function CoinIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={cn("w-4 h-4 shrink-0 inline-block", className)}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" fill="url(#fc_grad)" stroke="#BAE6FD" strokeWidth="1.5" />
      <path
        d="M12 5.5L16.8 12L12 18.5L7.2 12L12 5.5Z"
        fill="#E0F2FE"
        fillOpacity="0.92"
      />
      <path d="M12 5.5L16.8 12H12V5.5Z" fill="#7DD3FC" fillOpacity="0.65" />
      <defs>
        <linearGradient id="fc_grad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          <stop stopColor="#38BDF8" />
          <stop offset="0.55" stopColor="#0284C7" />
          <stop offset="1" stopColor="#4F46E5" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function MineFrishLogo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      className={cn("w-8 h-8 shrink-0", className)}
      aria-hidden="true"
    >
      {/* Isometric frosty diamond Minecraft block */}
      <path d="M18 3L32 10.8V25.2L18 33L4 25.2V10.8L18 3Z" fill="#0B192E" stroke="#38BDF8" strokeWidth="1.4" />
      <path d="M18 3L32 10.8L18 18.5L4 10.8L18 3Z" fill="url(#mf_top)" />
      <path d="M4 10.8L18 18.5V33L4 25.2V10.8Z" fill="url(#mf_left)" />
      <path d="M32 10.8L18 18.5V33L32 25.2V10.8Z" fill="url(#mf_right)" />
      {/* Pixelated snow/ice shimmer facets */}
      <path d="M12 19L15 20.6V23.8L12 22.2V19Z" fill="#E0F2FE" fillOpacity="0.85" />
      <path d="M22 21L26 18.8V22L22 24.2V21Z" fill="#BAE6FD" fillOpacity="0.7" />
      <path d="M18 7.5L23.5 10.6L18 13.7L12.5 10.6L18 7.5Z" fill="#FFFFFF" fillOpacity="0.65" />
      <defs>
        <linearGradient id="mf_top" x1="4" y1="3" x2="32" y2="18.5" gradientUnits="userSpaceOnUse">
          <stop stopColor="#E0F2FE" />
          <stop offset="0.55" stopColor="#7DD3FC" />
          <stop offset="1" stopColor="#38BDF8" />
        </linearGradient>
        <linearGradient id="mf_left" x1="4" y1="10.8" x2="18" y2="33" gradientUnits="userSpaceOnUse">
          <stop stopColor="#0EA5E9" />
          <stop offset="1" stopColor="#1E3A8A" />
        </linearGradient>
        <linearGradient id="mf_right" x1="32" y1="10.8" x2="18" y2="33" gradientUnits="userSpaceOnUse">
          <stop stopColor="#38BDF8" />
          <stop offset="1" stopColor="#4338CA" />
        </linearGradient>
      </defs>
    </svg>
  );
}
