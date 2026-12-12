import { portfolioConfig } from '../config/portfolioConfig';
import { buildWhatsAppUrl } from '../utils/portfolioLogic';

export function WhatsAppIcon({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M16.002 3.2c-7.06 0-12.8 5.74-12.8 12.8 0 2.26.59 4.46 1.71 6.4L3.2 28.8l6.58-1.72a12.74 12.74 0 0 0 6.22 1.61h.01c7.06 0 12.8-5.74 12.8-12.8 0-3.42-1.33-6.64-3.75-9.05A12.72 12.72 0 0 0 16.002 3.2zm0 23.33h-.01a10.6 10.6 0 0 1-5.4-1.48l-.39-.23-3.9 1.02 1.04-3.8-.25-.4a10.58 10.58 0 0 1-1.62-5.64c0-5.86 4.77-10.63 10.64-10.63 2.84 0 5.51 1.11 7.51 3.12a10.56 10.56 0 0 1 3.11 7.52c0 5.86-4.77 10.62-10.63 10.62zm5.83-7.96c-.32-.16-1.89-.93-2.18-1.04-.29-.11-.5-.16-.72.16-.21.32-.83 1.04-1.01 1.25-.19.21-.37.24-.69.08-.32-.16-1.35-.5-2.57-1.59-.95-.85-1.59-1.9-1.78-2.22-.19-.32-.02-.49.14-.65.14-.14.32-.37.48-.56.16-.19.21-.32.32-.53.11-.21.05-.4-.03-.56-.08-.16-.72-1.73-.99-2.37-.26-.63-.53-.54-.72-.55l-.61-.01c-.21 0-.56.08-.85.4-.29.32-1.12 1.09-1.12 2.66s1.15 3.09 1.31 3.3c.16.21 2.26 3.45 5.47 4.84.76.33 1.36.53 1.82.67.77.24 1.46.21 2.01.13.61-.09 1.89-.77 2.16-1.52.27-.75.27-1.39.19-1.52-.08-.13-.29-.21-.61-.37z" />
    </svg>
  );
}

export function WhatsAppFloatingButton() {
  const { contact } = portfolioConfig;
  const href = buildWhatsAppUrl(contact.whatsappNumber, contact.whatsappMessage);

  return (
    <div className="group fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 flex items-center">
      {/* Hover & Focus Tooltip */}
      <span
        role="tooltip"
        className="pointer-events-none mr-3 hidden rounded-lg border border-white/[0.12] bg-[#11131A] px-3 py-1.5 text-xs font-medium text-white shadow-lg opacity-0 translate-x-1 transition-all duration-150 group-hover:opacity-100 group-hover:translate-x-0 group-focus-within:opacity-100 group-focus-within:translate-x-0 sm:inline-block whitespace-nowrap"
      >
        Chat with me on WhatsApp
      </span>

      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with me on WhatsApp"
        title="Chat with me on WhatsApp"
        className="flex h-12 w-12 sm:h-13 sm:w-13 items-center justify-center rounded-full bg-[#25D366] text-[#051A0D] shadow-[0_8px_24px_rgba(37,211,102,0.28)] transition-transform duration-150 hover:scale-105 hover:bg-[#1EBE5D] active:scale-95"
      >
        <WhatsAppIcon className="h-6 w-6" />
      </a>
    </div>
  );
}
