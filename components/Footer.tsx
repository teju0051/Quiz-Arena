"use client";

export function Footer() {
  return (
    <footer className="w-full border-t border-slate-200 bg-white/95 py-4 px-6">
      <div className="mx-auto flex max-w-7xl items-center justify-center gap-3 text-xs font-medium tracking-wide text-slate-500">
        <span>Designed and Developed by</span>
        <img
          src="https://teju0051.github.io/Assets/zentehc-remove-bg.png"
          alt="Zen-Tech Logo"
          className="h-6 w-auto object-contain"
        />
      </div>
    </footer>
  );
}
