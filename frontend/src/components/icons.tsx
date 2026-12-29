import type { ComponentType } from 'react';

type IconProps = { className?: string };

// ==================== REALISTIC BRAND SVGs (AUTHENTIC GRADIENTS & DEPTH) ====================

function TelegramSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-tg-bg" x1="12" y1="1.5" x2="12" y2="22.5" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#37AEE2" />
          <stop offset="100%" stopColor="#1E96C8" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r="10.5" fill="url(#ic-tg-bg)" />
      <circle cx="12" cy="12" r="10" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="0.8" />
      <path d="M9.6 15.8 9.9 12.6l6.1-5.4-7.6 4.7-2.6-.8 11.4-4.4c.5-.2.9.1.7.8l-1.9 9c-.1.6-.5.8-1.1.5l-3-2.2-1.5 1.4c-.2.2-.4.3-.8.3Z" fill="#C8DAEA" />
      <path d="M17.36 7.12c.15-.64-.24-.92-.72-.74L6.1 10.45c-.68.27-.67.66-.12.83l2.69.84 6.24-3.93c.29-.18.56-.08.34.11l-5.05 4.56-.2 2.94c.29 0 .42-.13.58-.29l1.39-1.35 2.89 2.13c.53.29.92.14 1.05-.49l1.45-8.65Z" fill="#FFFFFF" />
    </svg>
  );
}

function WhatsAppSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-wa-bg" x1="12" y1="2" x2="12" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#5FFC7B" />
          <stop offset="100%" stopColor="#1FAF38" />
        </linearGradient>
      </defs>
      <path
        d="M12.04 2C6.54 2 2.08 6.46 2.08 11.96c0 1.76.46 3.47 1.33 4.98L2 22l5.2-1.36a9.9 9.9 0 0 0 4.84 1.24c5.5 0 9.96-4.46 9.96-9.96C22 6.46 17.54 2 12.04 2Z"
        fill="url(#ic-wa-bg)"
      />
      <path
        d="M12.04 2.75c5.08 0 9.21 4.13 9.21 9.21 0 5.08-4.13 9.21-9.21 9.21-1.6 0-3.15-.42-4.51-1.2l-.32-.19-3.09.81.83-3.01-.21-.33a9.16 9.16 0 0 1-1.41-4.89c0-5.08 4.13-9.21 9.21-9.21Z"
        stroke="#FFFFFF"
        strokeOpacity="0.28"
        strokeWidth="0.7"
      />
      <g transform="translate(12 12) scale(0.88) translate(-10.9 -10.7)">
        <path
          d="M16.97 14.84c-.25.71-1.47 1.35-2.04 1.44-.52.08-1.18.11-1.9-.12-.45-.14-1.02-.33-1.75-.65-3.08-1.33-5.09-4.43-5.24-4.63-.15-.21-1.25-1.67-1.25-3.18 0-1.51.79-2.26 1.08-2.57.28-.31.61-.39.82-.39h.59c.19 0 .44-.07.7.53.26.61.87 2.12.95 2.28.08.15.13.33.02.54-.1.21-.15.33-.31.51-.15.18-.32.4-.46.54-.15.15-.31.32-.13.63.18.31.8 1.31 1.71 2.13 1.18 1.05 2.17 1.38 2.48 1.53.31.15.49.13.67-.08.18-.21.77-.9.98-1.21.21-.31.41-.26.69-.15.28.1 1.79.85 2.1 1 .31.15.51.23.59.36.08.13.08.74-.17 1.46Z"
          fill="#FFFFFF"
        />
      </g>
    </svg>
  );
}

function DiscordSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-dc-bg" x1="3" y1="2" x2="21" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7289DA" />
          <stop offset="100%" stopColor="#4752C4" />
        </linearGradient>
      </defs>
      <rect x="1.5" y="1.5" width="21" height="21" rx="5.2" fill="url(#ic-dc-bg)" />
      <rect x="2" y="2" width="20" height="20" rx="4.7" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="0.8" />
      <path
        d="M17.85 7.45a13.4 13.4 0 0 0-3.32-1.03l-.41.84a12.4 12.4 0 0 0-4.24 0l-.41-.84a13.4 13.4 0 0 0-3.32 1.03c-2.1 3.16-2.67 6.24-2.38 9.28a13.5 13.5 0 0 0 4.07 2.06l.83-1.36a8.9 8.9 0 0 1-1.27-.61l.25-.2a9.6 9.6 0 0 0 8.72 0l.25.2c-.4.24-.83.44-1.27.61l.83 1.36a13.5 13.5 0 0 0 4.07-2.06c.33-3.52-.57-6.57-2.39-9.28Z"
        fill="#FFFFFF"
      />
      <circle cx="9.6" cy="13.5" r="1.35" fill="#4752C4" />
      <circle cx="14.4" cy="13.5" r="1.35" fill="#4752C4" />
    </svg>
  );
}

function DockerSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-dk-whale" x1="3" y1="11" x2="21" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2496ED" />
          <stop offset="100%" stopColor="#0E4DB7" />
        </linearGradient>
      </defs>
      <rect x="4.5" y="9.2" width="2.5" height="2.2" rx="0.4" fill="#1D63ED" />
      <rect x="7.6" y="9.2" width="2.5" height="2.2" rx="0.4" fill="#2496ED" />
      <rect x="10.7" y="9.2" width="2.5" height="2.2" rx="0.4" fill="#1D63ED" />
      <rect x="13.8" y="9.2" width="2.5" height="2.2" rx="0.4" fill="#2496ED" />
      <rect x="7.6" y="6.4" width="2.5" height="2.2" rx="0.4" fill="#38BDF8" />
      <rect x="10.7" y="6.4" width="2.5" height="2.2" rx="0.4" fill="#2496ED" />
      <rect x="13.8" y="6.4" width="2.5" height="2.2" rx="0.4" fill="#38BDF8" />
      <rect x="10.7" y="3.6" width="2.5" height="2.2" rx="0.4" fill="#7DD3FC" />
      <path
        d="M21.8 11.6c-.5-.35-1.55-.45-2.35-.25-.15-.8-.62-1.48-1.35-2.02l-.42-.3-.28.44c-.38.62-.48 1.52-.28 2.28.12.44.34.82.65 1.1-.55.28-1.4.45-2.38.45H2.4c-.18 1.5.12 3.15.95 4.4 1.02 1.55 2.7 2.35 4.95 2.35 4.45 0 7.75-2.02 9.25-5.75.72.02 1.98-.05 2.65-1.32l.28-.62-.68-.76Z"
        fill="url(#ic-dk-whale)"
      />
      <circle cx="6.2" cy="15.3" r="0.95" fill="#FFFFFF" />
    </svg>
  );
}

function GitHubSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-gh-bg" x1="12" y1="2" x2="12" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#333840" />
          <stop offset="100%" stopColor="#14171A" />
        </linearGradient>
      </defs>
      <path
        d="M12 2.2C6.58 2.2 2.2 6.66 2.2 12.16c0 4.4 2.82 8.13 6.72 9.45.49.09.67-.21.67-.47 0-.23-.01-.85-.01-1.67-2.73.6-3.31-1.33-3.31-1.33-.45-1.15-1.09-1.45-1.09-1.45-.89-.62.07-.6.07-.6.98.07 1.5 1.03 1.5 1.03.88 1.52 2.3 1.08 2.86.83.09-.64.34-1.08.62-1.33-2.18-.25-4.47-1.11-4.47-4.93 0-1.09.38-1.98 1.01-2.68-.1-.25-.44-1.26.1-2.63 0 0 .83-.27 2.7 1.02a9.2 9.2 0 0 1 4.92 0c1.88-1.29 2.7-1.02 2.7-1.02.54 1.37.2 2.38.1 2.63.63.7 1.01 1.59 1.01 2.68 0 3.83-2.3 4.68-4.49 4.92.35.31.67.92.67 1.85 0 1.33-.01 2.4-.01 2.73 0 .26.18.57.68.47a9.97 9.97 0 0 0 6.71-9.45C21.8 6.66 17.42 2.2 12 2.2Z"
        fill="url(#ic-gh-bg)"
      />
    </svg>
  );
}

function ZabbixBrandSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-zbx-bg" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#EA1D24" />
          <stop offset="100%" stopColor="#A60000" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="20" height="20" rx="4" fill="url(#ic-zbx-bg)" />
      <rect x="2.5" y="2.5" width="19" height="19" rx="3.5" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="0.8" />
      <path d="M6.8 6.8h10.4v2.05L10.1 15.1h7.1v2.1H6.8v-2.05l7.1-6.25H6.8V6.8Z" fill="#FFFFFF" />
    </svg>
  );
}

function ActiveDirectorySvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="2.4" y="2.4" width="8.9" height="8.9" rx="1.4" fill="#F25022" />
      <rect x="12.7" y="2.4" width="8.9" height="8.9" rx="1.4" fill="#7FBA00" />
      <rect x="2.4" y="12.7" width="8.9" height="8.9" rx="1.4" fill="#00A4EF" />
      <rect x="12.7" y="12.7" width="8.9" height="8.9" rx="1.4" fill="#FFB900" />
      <rect x="2.4" y="2.4" width="8.9" height="4.4" rx="1.4" fill="#FFFFFF" fillOpacity="0.14" />
      <rect x="12.7" y="2.4" width="8.9" height="4.4" rx="1.4" fill="#FFFFFF" fillOpacity="0.14" />
    </svg>
  );
}

function SlackTeamsSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M6.2 14.5a1.8 1.8 0 1 1-1.8-1.8h1.8v1.8Zm.9 0a1.8 1.8 0 1 1 3.6 0v4.5a1.8 1.8 0 1 1-3.6 0v-4.5Z" fill="#E01E5A" />
      <path d="M9.5 6.2a1.8 1.8 0 1 1 1.8-1.8v1.8H9.5Zm0 .9a1.8 1.8 0 1 1 0 3.6H5a1.8 1.8 0 1 1 0-3.6h4.5Z" fill="#36C5F0" />
      <path d="M17.8 9.5a1.8 1.8 0 1 1 1.8 1.8h-1.8V9.5Zm-.9 0a1.8 1.8 0 1 1-3.6 0V5a1.8 1.8 0 1 1 3.6 0v4.5Z" fill="#2EB67D" />
      <path d="M14.5 17.8a1.8 1.8 0 1 1-1.8 1.8v-1.8h1.8Zm0-.9a1.8 1.8 0 1 1 0-3.6H19a1.8 1.8 0 1 1 0 3.6h-4.5Z" fill="#ECB22E" />
    </svg>
  );
}

function MailSmtpSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-mail-bg" x1="3" y1="4" x2="21" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#28A8EA" />
          <stop offset="100%" stopColor="#005A9E" />
        </linearGradient>
      </defs>
      <rect x="2" y="4.2" width="20" height="15.6" rx="3" fill="url(#ic-mail-bg)" />
      <path d="M2.5 18.8 9.2 12.6l2.8 2 2.8-2 6.7 6.2c-.4.6-1.1 1-1.9 1H4.4c-.8 0-1.5-.4-1.9-1Z" fill="#004578" fillOpacity="0.45" />
      <path d="M2.6 5.6 12 12.8l9.4-7.2" stroke="#FFFFFF" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="2.5" y="4.7" width="19" height="14.6" rx="2.5" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="0.7" />
    </svg>
  );
}

function SshTerminalSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-ssh-bg" x1="12" y1="3" x2="12" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#273449" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
      </defs>
      <rect x="2" y="3.2" width="20" height="17.6" rx="3.2" fill="url(#ic-ssh-bg)" />
      <path d="M2 7.6h20" stroke="#334155" strokeWidth="1" />
      <rect x="2.4" y="3.6" width="19.2" height="16.8" rx="2.8" stroke="#94A3B8" strokeOpacity="0.3" strokeWidth="0.7" />
      <circle cx="5.2" cy="5.5" r="0.95" fill="#FF5F56" />
      <circle cx="8" cy="5.5" r="0.95" fill="#FFBD2E" />
      <circle cx="10.8" cy="5.5" r="0.95" fill="#27C93F" />
      <path d="m6.2 11.7 3.2 2.4-3.2 2.4" stroke="#4ADE80" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M11.6 16.5h5.8" stroke="#E2E8F0" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

function JavaScriptSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-js-bg" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FCE74C" />
          <stop offset="100%" stopColor="#E5C400" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="20" height="20" rx="4" fill="url(#ic-js-bg)" />
      <rect x="2.5" y="2.5" width="19" height="19" rx="3.5" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="0.8" />
      <path
        d="M10.4 16.5c0 1.4-.82 2.2-2.22 2.2-.95 0-1.64-.45-2.02-1.15l1.2-.73c.22.38.45.65.87.65.43 0 .7-.18.7-.88V10.8h1.47v5.7Zm3.92 2.2c-1.33 0-2.25-.62-2.66-1.45l1.19-.7c.31.5.72.86 1.44.86.6 0 .99-.3.99-.72 0-.5-.39-.68-1.08-.98l-.38-.16c-1.08-.46-1.8-1.03-1.8-2.24 0-1.12.85-1.97 2.18-1.97.95 0 1.63.33 2.12 1.19l-1.16.74c-.26-.46-.53-.64-.96-.64-.44 0-.71.28-.71.64 0 .45.28.63.92.91l.38.16c1.27.54 1.99 1.1 1.99 2.34 0 1.34-1.05 2.02-2.46 2.02Z"
        fill="#1E1E1E"
      />
    </svg>
  );
}

function ItsmJiraGlpiSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-jira-bg" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2684FF" />
          <stop offset="100%" stopColor="#0052CC" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="20" height="20" rx="4.5" fill="url(#ic-jira-bg)" />
      <rect x="2.5" y="2.5" width="19" height="19" rx="4" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="0.8" />
      <path d="M16.8 6.5h-5.3a2.4 2.4 0 0 0 2.4 2.4h1v1a2.4 2.4 0 0 0 2.4 2.4V7a.5.5 0 0 0-.5-.5Z" fill="#FFFFFF" />
      <path d="M13.9 9.4H8.6A2.4 2.4 0 0 0 11 11.8h1v1a2.4 2.4 0 0 0 2.4 2.4V9.9a.5.5 0 0 0-.5-.5Z" fill="#B3D4FF" />
      <path d="M11 12.3H5.7a2.4 2.4 0 0 0 2.4 2.4h1v1a2.4 2.4 0 0 0 2.4 2.4v-5.3a.5.5 0 0 0-.5-.5Z" fill="#DEEBFF" />
    </svg>
  );
}

function SqlDatabaseSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-db-body" x1="4.5" y1="12" x2="19.5" y2="12" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1E40AF" />
          <stop offset="45%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
        <linearGradient id="ic-db-top" x1="4.5" y1="4" x2="19.5" y2="9" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#93C5FD" />
          <stop offset="100%" stopColor="#3B82F6" />
        </linearGradient>
      </defs>
      <path d="M4.5 6.5v11c0 1.7 3.36 3 7.5 3s7.5-1.3 7.5-3v-11H4.5Z" fill="url(#ic-db-body)" />
      <ellipse cx="12" cy="6.5" rx="7.5" ry="3" fill="url(#ic-db-top)" stroke="#1E3A8A" strokeOpacity="0.4" strokeWidth="0.9" />
      <path d="M4.5 11.8c0 1.66 3.36 3 7.5 3s7.5-1.34 7.5-3" stroke="#BFDBFE" strokeOpacity="0.8" strokeWidth="1.2" />
      <path d="M4.5 16.5c0 1.66 3.36 3 7.5 3s7.5-1.34 7.5-3" stroke="#93C5FD" strokeOpacity="0.55" strokeWidth="1.1" />
    </svg>
  );
}

// ==================== REALISTIC HARDWARE & OPERATIONS SVGs ====================

function PlaySvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-play-bg" x1="5" y1="3" x2="19" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r="9.8" fill="url(#ic-play-bg)" />
      <circle cx="12" cy="12" r="9.2" stroke="#FFFFFF" strokeOpacity="0.25" strokeWidth="0.8" />
      <path d="M9.8 8.2 16.5 12l-6.7 3.8V8.2Z" fill="#FFFFFF" />
    </svg>
  );
}

function WebhookSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-wh-bg" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FB923C" />
          <stop offset="100%" stopColor="#C2410C" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="20" height="20" rx="5" fill="url(#ic-wh-bg)" />
      <rect x="2.5" y="2.5" width="19" height="19" rx="4.5" stroke="#FFFFFF" strokeOpacity="0.24" strokeWidth="0.8" />
      <path d="M11 8.8 8 14.3M13 8.8l3 5.5M9.2 16.2h5.6" stroke="#FFFFFF" strokeWidth="1.9" strokeLinecap="round" />
      <circle cx="12" cy="7.2" r="2.1" fill="#FFFFFF" />
      <circle cx="7.4" cy="16.2" r="2.1" fill="#FED7AA" />
      <circle cx="16.6" cy="16.2" r="2.1" fill="#FFFFFF" />
    </svg>
  );
}

function ClockSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-clk-rim" x1="4" y1="3" x2="20" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12.5" r="9" fill="url(#ic-clk-rim)" />
      <circle cx="12" cy="12.5" r="6.9" fill="#F8FAFC" />
      <path d="M12 8.2v4.3l3.1 2" stroke="#1E3A8A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="12" cy="12.5" r="1.2" fill="#2563EB" />
      <path d="M9.5 2.4h5" stroke="#2563EB" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function ActivitySvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-mon-screen" x1="12" y1="3.5" x2="12" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#090D16" />
        </linearGradient>
      </defs>
      <rect x="2" y="3.2" width="20" height="14.4" rx="2.8" fill="url(#ic-mon-screen)" stroke="#475569" strokeWidth="0.8" />
      <path d="M4.6 10.6h3.2l1.6-4.2 2.4 7.8 2-3.6h5.6" stroke="#34D399" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12 17.6v2.6M8.2 20.6h7.6" stroke="#64748B" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function CpuSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-cpu-die" x1="5" y1="5" x2="19" y2="19" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#475569" />
          <stop offset="100%" stopColor="#1E293B" />
        </linearGradient>
        <linearGradient id="ic-cpu-core" x1="8.5" y1="8.5" x2="15.5" y2="15.5" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
      </defs>
      <path d="M9 2.2v3M12 2.2v3M15 2.2v3M9 18.8v3M12 18.8v3M15 18.8v3M2.2 9h3M2.2 12h3M2.2 15h3M18.8 9h3M18.8 12h3M18.8 15h3" stroke="#94A3B8" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="5" y="5" width="14" height="14" rx="2.6" fill="url(#ic-cpu-die)" stroke="#CBD5E1" strokeOpacity="0.35" strokeWidth="0.8" />
      <rect x="8.6" y="8.6" width="6.8" height="6.8" rx="1.2" fill="url(#ic-cpu-core)" />
    </svg>
  );
}

function LockSslSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-ssl-shield" x1="5" y1="3" x2="19" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#14B8A6" />
          <stop offset="100%" stopColor="#0F766E" />
        </linearGradient>
        <linearGradient id="ic-ssl-lock" x1="8" y1="11" x2="16" y2="17" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>
      <path d="M12 2.2 4.3 5.2v6c0 5 3.3 9.2 7.7 10.6 4.4-1.4 7.7-5.6 7.7-10.6v-6L12 2.2Z" fill="url(#ic-ssl-shield)" />
      <path d="M9.8 11V9.3a2.2 2.2 0 0 1 4.4 0V11" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
      <rect x="8.3" y="10.8" width="7.4" height="5.8" rx="1.4" fill="url(#ic-ssl-lock)" />
    </svg>
  );
}

function ScanSearchSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="ic-radar-bg" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#0F172A" />
        </radialGradient>
      </defs>
      <circle cx="12" cy="12" r="9.6" fill="url(#ic-radar-bg)" stroke="#38BDF8" strokeWidth="1.4" />
      <circle cx="12" cy="12" r="5.6" stroke="#38BDF8" strokeOpacity="0.45" strokeWidth="1.2" strokeDasharray="3 2" />
      <path d="M12 12 18.2 7.8" stroke="#34D399" strokeWidth="1.9" strokeLinecap="round" />
      <circle cx="12" cy="12" r="2" fill="#34D399" />
      <circle cx="15.8" cy="14.8" r="1.2" fill="#FBBF24" />
    </svg>
  );
}

function PowerSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-pwr-bg" x1="4" y1="3" x2="20" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FB923C" />
          <stop offset="100%" stopColor="#C2410C" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r="9.6" fill="url(#ic-pwr-bg)" />
      <circle cx="12" cy="12" r="9" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="0.8" />
      <path d="M12 5.5v6" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M7.8 8.2a6.2 6.2 0 1 0 8.4 0" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" />
    </svg>
  );
}

function FileTextSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-doc-bg" x1="5" y1="3" x2="19" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
      </defs>
      <path d="M5.5 2.8h8.7L19 7.6V20a1.3 1.3 0 0 1-1.3 1.3H5.5A1.3 1.3 0 0 1 4.2 20V4.1a1.3 1.3 0 0 1 1.3-1.3Z" fill="url(#ic-doc-bg)" />
      <path d="M14.2 2.8v4.8H19" fill="#BFDBFE" />
      <path d="M7.8 11.8h8.4M7.8 15h8.4M7.8 18h5" stroke="#FFFFFF" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function GitBranchSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-if-bg" x1="3" y1="3" x2="21" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#5B21B6" />
        </linearGradient>
      </defs>
      <path d="M12 2.4 21.6 12 12 21.6 2.4 12 12 2.4Z" fill="url(#ic-if-bg)" />
      <path d="M9.2 12h5.6M12 9.2v5.6" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" />
    </svg>
  );
}

function SplitSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M7.5 12h9M9.5 12c1.6 0 2.3-6 7-6M9.5 12c1.6 0 2.3 6 7 6" stroke="#6366F1" strokeWidth="2" strokeLinecap="round" />
      <circle cx="5.2" cy="12" r="2.4" fill="#4338CA" />
      <circle cx="18.5" cy="6" r="2.2" fill="#10B981" />
      <circle cx="18.5" cy="12" r="2.2" fill="#F59E0B" />
      <circle cx="18.5" cy="18" r="2.2" fill="#0EA5E9" />
    </svg>
  );
}

function SlidersSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M3.5 7h17M3.5 12h17M3.5 17h17" stroke="#64748B" strokeWidth="2" strokeLinecap="round" />
      <circle cx="9" cy="7" r="2.6" fill="#0D9488" stroke="#FFFFFF" strokeWidth="0.9" />
      <circle cx="15.5" cy="12" r="2.6" fill="#0284C7" stroke="#FFFFFF" strokeWidth="0.9" />
      <circle cx="10.5" cy="17" r="2.6" fill="#6366F1" stroke="#FFFFFF" strokeWidth="0.9" />
    </svg>
  );
}

function RegexSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-rx-bg" x1="2" y1="3" x2="22" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F43F5E" />
          <stop offset="100%" stopColor="#BE123C" />
        </linearGradient>
      </defs>
      <rect x="2.5" y="3.5" width="19" height="17" rx="3.4" fill="url(#ic-rx-bg)" />
      <circle cx="7.8" cy="15.4" r="1.8" fill="#FFFFFF" />
      <path d="M14.8 7.8v7.4M11.6 9.7l6.4 3.6M18 9.7l-6.4 3.6" stroke="#FFFFFF" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

function TimerSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-tm-sand" x1="8" y1="4" x2="16" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>
      <path d="M6.5 3.2h11M6.5 20.8h11" stroke="#92400E" strokeWidth="2.1" strokeLinecap="round" />
      <path d="M8 3.5v3.2c0 2 1.8 3.6 4 5.3-2.2 1.7-4 3.3-4 5.3v3.2h8v-3.2c0-2-1.8-3.6-4-5.3 2.2-1.7 4-3.3 4-5.3V3.5H8Z" fill="url(#ic-tm-sand)" stroke="#92400E" strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  );
}

function GlobeSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="ic-gl-bg" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#0369A1" />
        </radialGradient>
      </defs>
      <circle cx="12" cy="12" r="9.4" fill="url(#ic-gl-bg)" />
      <ellipse cx="12" cy="12" rx="4.2" ry="9.2" stroke="#E0F2FE" strokeOpacity="0.85" strokeWidth="1.4" />
      <path d="M3.2 9.2h17.6M3.2 14.8h17.6" stroke="#E0F2FE" strokeOpacity="0.85" strokeWidth="1.4" />
    </svg>
  );
}

function NetworkSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M12 8v4M5.8 16v-4h12.4v4" stroke="#64748B" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="8.8" y="3" width="6.4" height="5" rx="1.4" fill="#0369A1" />
      <rect x="2.8" y="16" width="6" height="5" rx="1.4" fill="#0EA5E9" />
      <rect x="15.2" y="16" width="6" height="5" rx="1.4" fill="#0EA5E9" />
    </svg>
  );
}

function ApiKeySvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-key-gold" x1="3" y1="7" x2="14" y2="17" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>
      <circle cx="8.2" cy="12" r="4.8" fill="url(#ic-key-gold)" stroke="#92400E" strokeWidth="1.4" />
      <circle cx="8.2" cy="12" r="1.6" fill="#FFFFFF" />
      <path d="M13 12h8.2M17.5 12v3.2M20.3 12v2.3" stroke="#B45309" strokeWidth="2.1" strokeLinecap="round" />
    </svg>
  );
}

function FormInputSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-frm-bg" x1="3" y1="2.5" x2="21" y2="21.5" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7E57C2" />
          <stop offset="100%" stopColor="#512DA8" />
        </linearGradient>
      </defs>
      <rect x="3" y="2.5" width="18" height="19" rx="3.4" fill="url(#ic-frm-bg)" />
      <rect x="6.2" y="6.5" width="11.6" height="2.3" rx="1" fill="#FFFFFF" />
      <rect x="6.2" y="10.8" width="8.5" height="2.3" rx="1" fill="#D1C4E9" />
      <rect x="6.2" y="15.2" width="11.6" height="2.8" rx="1.2" fill="#B39DDB" />
    </svg>
  );
}

function ImapMailSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-imap-bg" x1="2" y1="4.5" x2="22" y2="19.5" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F87171" />
          <stop offset="100%" stopColor="#DC2626" />
        </linearGradient>
      </defs>
      <rect x="2.2" y="4.5" width="19.6" height="15" rx="2.8" fill="url(#ic-imap-bg)" />
      <path d="M2.6 6.2 12 13.1l9.4-6.9" stroke="#FFFFFF" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="18.2" cy="6.2" r="3.2" fill="#FBBF24" stroke="#FFFFFF" strokeWidth="1.2" />
    </svg>
  );
}

function SubWorkflowSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="2.5" y="3.5" width="8" height="6.5" rx="1.8" fill="#4F46E5" />
      <rect x="13.5" y="14" width="8" height="6.5" rx="1.8" fill="#0284C7" />
      <path d="M10.5 6.8h4.2a2.5 2.5 0 0 1 2.5 2.5V14" stroke="#4F46E5" strokeWidth="2" strokeLinecap="round" />
      <path d="m14.8 11.8 2.4 2.4 2.4-2.4" stroke="#4F46E5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Microsoft365Svg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-m365-a" x1="3.5" y1="3" x2="12" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#50E6FF" />
          <stop offset="100%" stopColor="#0078D4" />
        </linearGradient>
      </defs>
      <path d="M12 2.4 3.5 6.8v10.4l4.4 2.3V9.6l4.1-2.1 4.1 2.1v6.6l-4.1 2.1-2.1-1.1v3.2l2.1 1.1 8.5-4.4V6.8L12 2.4Z" fill="#005A9E" />
      <path d="M12 2.4 3.5 6.8v10.4l4.4 2.3V9.6l4.1-2.1V2.4Z" fill="url(#ic-m365-a)" />
    </svg>
  );
}

function ProxmoxSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-pve-bg" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3F3F46" />
          <stop offset="100%" stopColor="#18181B" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="20" height="20" rx="4.5" fill="url(#ic-pve-bg)" />
      <rect x="2.5" y="2.5" width="19" height="19" rx="4" stroke="#FFFFFF" strokeOpacity="0.16" strokeWidth="0.8" />
      <path d="m6.2 6.8 5.8 5.2-5.8 5.2" stroke="#F97316" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="m17.8 6.8-5.8 5.2 5.8 5.2" stroke="#FB923C" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function StorageBackupSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-s3-body" x1="4.5" y1="12" x2="19.5" y2="12" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#B91C1C" />
          <stop offset="50%" stopColor="#EF4444" />
          <stop offset="100%" stopColor="#991B1B" />
        </linearGradient>
      </defs>
      <path d="M4.5 7.5 6.3 19.2c.2 1.2 2.6 2.1 5.7 2.1s5.5-.9 5.7-2.1L19.5 7.5H4.5Z" fill="url(#ic-s3-body)" />
      <ellipse cx="12" cy="7.5" rx="7.5" ry="2.8" fill="#FCA5A5" stroke="#991B1B" strokeWidth="1" />
      <path d="M12 11.2v5.4M9.5 14l2.5 2.6 2.5-2.6" stroke="#FFFFFF" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function NetworkDeviceSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-rtr-chassis" x1="12" y1="12" x2="12" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
      </defs>
      <path d="M7 12.5V6.2M17 12.5V6.2" stroke="#64748B" strokeWidth="2" strokeLinecap="round" />
      <circle cx="7" cy="5.4" r="1.6" fill="#38BDF8" />
      <circle cx="17" cy="5.4" r="1.6" fill="#38BDF8" />
      <rect x="2.2" y="12.2" width="19.6" height="8" rx="2.2" fill="url(#ic-rtr-chassis)" stroke="#94A3B8" strokeOpacity="0.35" strokeWidth="0.8" />
      <circle cx="6.2" cy="16.2" r="1.2" fill="#4ADE80" />
      <circle cx="9.8" cy="16.2" r="1.2" fill="#4ADE80" />
      <circle cx="13.4" cy="16.2" r="1.2" fill="#FBBF24" />
      <rect x="16.4" y="15" width="3.2" height="2.4" rx="0.5" fill="#475569" />
    </svg>
  );
}

function GeminiAiSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-gem-bg" x1="3" y1="3" x2="21" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="50%" stopColor="#4285F4" />
          <stop offset="100%" stopColor="#9333EA" />
        </linearGradient>
      </defs>
      <path
        d="M12 2c.95 5 5 9.05 10 10-5 .95-9.05 5-10 10-.95-5-5-9.05-10-10 5-.95 9.05-5 10-10Z"
        fill="url(#ic-gem-bg)"
      />
      <circle cx="12" cy="12" r="2" fill="#FFFFFF" fillOpacity="0.9" />
    </svg>
  );
}

function TeamsSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-tms-box" x1="2" y1="7" x2="12" y2="17" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#5B63D3" />
          <stop offset="100%" stopColor="#3B429F" />
        </linearGradient>
      </defs>
      <circle cx="17.5" cy="7.5" r="2.3" fill="#5059C9" />
      <path d="M15.2 10.6h4.6a1.4 1.4 0 0 1 1.4 1.4v3.4a3.2 3.2 0 0 1-3.2 3.2h-.6a2.8 2.8 0 0 1-2.2-1.1v-6.9Z" fill="#5059C9" />
      <circle cx="12.5" cy="6.5" r="3" fill="#7B83EB" />
      <path d="M8.5 10.5h7a1.8 1.8 0 0 1 1.8 1.8v4.2a4.5 4.5 0 0 1-4.5 4.5h-.6a4.5 4.5 0 0 1-4.5-4.5v-5.2a.8.8 0 0 1 .8-.8Z" fill="#7B83EB" />
      <rect x="2.2" y="7.2" width="10.2" height="10.2" rx="2.2" fill="url(#ic-tms-box)" />
      <path d="M5 10.2h4.6v1.3H7.9v3.8H6.7v-3.8H5v-1.3Z" fill="#FFFFFF" />
    </svg>
  );
}

function CloudflareSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-cf-a" x1="5" y1="6" x2="19" y2="16" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FB923C" />
          <stop offset="100%" stopColor="#EA580C" />
        </linearGradient>
      </defs>
      <path
        d="M17.2 15.8H6.1a3.4 3.4 0 0 1-.4-6.78 4.8 4.8 0 0 1 9.12-1.56 3.55 3.55 0 0 1 5.08 2.9 2.75 2.75 0 0 1-.1 5.44h-2.6Z"
        fill="url(#ic-cf-a)"
      />
      <path
        d="M17.6 15.8h2.6a2.3 2.3 0 0 0 .3-4.57 2.8 2.8 0 0 0-4.42-1.26c.88.55 1.48 1.52 1.52 2.63v3.2Z"
        fill="#FDBA74"
      />
    </svg>
  );
}

function KubernetesSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-k8s-bg" x1="3" y1="2" x2="21" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4F86F7" />
          <stop offset="100%" stopColor="#1E40AF" />
        </linearGradient>
      </defs>
      <path d="M12 2 20.5 6.4 22 15.6 15.8 21.8H8.2L2 15.6 3.5 6.4 12 2Z" fill="url(#ic-k8s-bg)" />
      <circle cx="12" cy="12" r="4.2" stroke="#FFFFFF" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="1.4" fill="#FFFFFF" />
      <path
        d="M12 5.2v2.6M12 16.2v2.6M6.1 8.6l2.2 1.3M15.7 14.1l2.2 1.3M17.9 8.6l-2.2 1.3M8.3 14.1l-2.2 1.3"
        stroke="#FFFFFF"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function AwsSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-aws-bg" x1="2" y1="2.5" x2="22" y2="21.5" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="100%" stopColor="#131A22" />
        </linearGradient>
      </defs>
      <rect x="2" y="2.5" width="20" height="19" rx="4.2" fill="url(#ic-aws-bg)" />
      <text x="12" y="12.2" textAnchor="middle" fill="#FFFFFF" fontSize="6.6" fontWeight="800" fontFamily="Geist, sans-serif">
        AWS
      </text>
      <path d="M6.2 15.5c3.2 2 8.2 2 11.2-.2" stroke="#FF9900" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M15.8 14.6 18 15l-.6 2.1" stroke="#FF9900" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function GrafanaSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-grf-bg" x1="4" y1="3" x2="20" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF9E0B" />
          <stop offset="100%" stopColor="#E65100" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r="9.6" fill="url(#ic-grf-bg)" />
      <path
        d="M12 5.4c3.8 0 6.6 2.7 6.6 6.4 0 3.7-2.9 6.6-6.6 6.6-3.2 0-5.7-2.2-5.7-5.1 0-2.6 2-4.6 4.6-4.6 2.1 0 3.7 1.5 3.7 3.4 0 1.5-1.1 2.7-2.6 2.7-1.1 0-2-.8-2-1.8"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function PowerShellSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-ps-bg" x1="3" y1="4.5" x2="21" y2="19.5" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1D4ED8" />
          <stop offset="100%" stopColor="#012456" />
        </linearGradient>
      </defs>
      <path d="M5.2 4.5h15.2a1.6 1.6 0 0 1 1.55 2l-2.8 11.4a1.6 1.6 0 0 1-1.55 1.2H2.8a1.6 1.6 0 0 1-1.55-2L4.05 5.7A1.6 1.6 0 0 1 5.2 4.5Z" fill="url(#ic-ps-bg)" />
      <path d="m7.4 9 3.6 3-3.6 3" stroke="#93C5FD" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12.2 15h4" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function GoogleSheetsSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-sh-bg" x1="5" y1="2.5" x2="19" y2="21.5" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34A853" />
          <stop offset="100%" stopColor="#0D7A3E" />
        </linearGradient>
      </defs>
      <path d="M6 2.5h8.2L19.5 7.8V20a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 20V4A1.5 1.5 0 0 1 6 2.5Z" fill="url(#ic-sh-bg)" />
      <path d="M14.2 2.5v5.3h5.3l-5.3-5.3Z" fill="#A7F3D0" />
      <rect x="7.5" y="10.8" width="9" height="7" rx="0.8" stroke="#FFFFFF" strokeWidth="1.4" />
      <path d="M7.5 14.3h9M11.6 10.8v7" stroke="#FFFFFF" strokeWidth="1.3" />
    </svg>
  );
}

function GoogleDriveSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M8.5 3.5h7l6 10.5h-7L8.5 3.5Z" fill="#FFBA00" />
      <path d="M8.5 3.5 2.5 14l3.5 6 6-10.5-3.5-6Z" fill="#00AC47" />
      <path d="M6 20h12l3.5-6h-12L6 20Z" fill="#0066DA" />
    </svg>
  );
}

function NotionSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="3.5" fill="#FFFFFF" stroke="#18181B" strokeWidth="1.8" />
      <path d="M8.3 16.8V7.6h1.9l4.2 6.2V7.6h1.7v9.2h-1.8l-4.3-6.4v6.4H8.3Z" fill="#18181B" />
    </svg>
  );
}

function TrelloSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-tr-bg" x1="2.5" y1="2.5" x2="21.5" y2="21.5" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0284C7" />
          <stop offset="100%" stopColor="#0369A1" />
        </linearGradient>
      </defs>
      <rect x="2.5" y="2.5" width="19" height="19" rx="3.8" fill="url(#ic-tr-bg)" />
      <rect x="5.5" y="5.5" width="5.2" height="11.5" rx="1.2" fill="#FFFFFF" />
      <rect x="13.3" y="5.5" width="5.2" height="7.4" rx="1.2" fill="#FFFFFF" />
    </svg>
  );
}

function SecurityCveSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-sec-bg" x1="5" y1="3" x2="19" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#EF4444" />
          <stop offset="100%" stopColor="#991B1B" />
        </linearGradient>
      </defs>
      <path d="M12 2.4 4.5 5.4v5.7c0 4.9 3.2 9.2 7.5 10.5 4.3-1.3 7.5-5.6 7.5-10.5V5.4L12 2.4Z" fill="url(#ic-sec-bg)" />
      <path d="M12 7.8v5" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" />
      <circle cx="12" cy="15.8" r="1.25" fill="#FFFFFF" />
    </svg>
  );
}

function KeyGenSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-kg-bg" x1="2.5" y1="2.5" x2="21.5" y2="21.5" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#5B21B6" />
        </linearGradient>
      </defs>
      <rect x="2.5" y="2.5" width="19" height="19" rx="4.5" fill="url(#ic-kg-bg)" />
      <circle cx="9.2" cy="12" r="2.8" stroke="#FFFFFF" strokeWidth="1.9" />
      <path d="M12 12h6.2M15.8 12v2.4M18 12v1.8" stroke="#FFFFFF" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

function NtfySvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-ntfy-bg" x1="4" y1="3" x2="20" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2DD4BF" />
          <stop offset="100%" stopColor="#0F766E" />
        </linearGradient>
      </defs>
      <path d="M4 5.2A2.2 2.2 0 0 1 6.2 3h11.6A2.2 2.2 0 0 1 20 5.2v9.6a2.2 2.2 0 0 1-2.2 2.2H9.2L4 21v-4V5.2Z" fill="url(#ic-ntfy-bg)" />
      <path d="m8 8.3 2.8 2.2L8 12.7M12.2 12.7h3.8" stroke="#FFFFFF" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function TwilioSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-tw-bg" x1="4" y1="3" x2="20" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF4D63" />
          <stop offset="100%" stopColor="#C81E35" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r="9.8" fill="url(#ic-tw-bg)" />
      <circle cx="12" cy="12" r="6.8" stroke="#FFFFFF" strokeWidth="1.8" />
      <circle cx="9.7" cy="9.7" r="1.45" fill="#FFFFFF" />
      <circle cx="14.3" cy="9.7" r="1.45" fill="#FFFFFF" />
      <circle cx="9.7" cy="14.3" r="1.45" fill="#FFFFFF" />
      <circle cx="14.3" cy="14.3" r="1.45" fill="#FFFFFF" />
    </svg>
  );
}

function ReportTableSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-rpt-bg" x1="3" y1="3.5" x2="21" y2="20.5" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0EA5E9" />
          <stop offset="100%" stopColor="#0369A1" />
        </linearGradient>
      </defs>
      <rect x="2.8" y="3.5" width="18.4" height="17" rx="3.2" fill="url(#ic-rpt-bg)" />
      <path d="M3.2 8.5h17.6M9.2 8.5v11.6M3.2 14h17.6" stroke="#FFFFFF" strokeOpacity="0.9" strokeWidth="1.6" />
    </svg>
  );
}

function FilterDataSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-flt-bg" x1="2.5" y1="2.5" x2="21.5" y2="21.5" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6366F1" />
          <stop offset="100%" stopColor="#3730A3" />
        </linearGradient>
      </defs>
      <rect x="2.5" y="2.5" width="19" height="19" rx="4.5" fill="url(#ic-flt-bg)" />
      <path d="M6.5 7.5h11l-4.2 5v4.3l-2.6 1.2v-5.5l-4.2-5Z" fill="#FFFFFF" />
    </svg>
  );
}

function MergeDataSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-mrg-bg" x1="2.5" y1="2.5" x2="21.5" y2="21.5" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#14B8A6" />
          <stop offset="100%" stopColor="#0F766E" />
        </linearGradient>
      </defs>
      <rect x="2.5" y="2.5" width="19" height="19" rx="4.5" fill="url(#ic-mrg-bg)" />
      <path d="M7.5 7.5v3.2a2.5 2.5 0 0 0 2.5 2.5h4a2.5 2.5 0 0 0 2.5-2.5V7.5M12 13.2v4.3" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
      <circle cx="7.5" cy="7.2" r="1.3" fill="#FFFFFF" />
      <circle cx="16.5" cy="7.2" r="1.3" fill="#FFFFFF" />
      <circle cx="12" cy="17.5" r="1.3" fill="#FFFFFF" />
    </svg>
  );
}

function CalendarCalcSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-cal-bg" x1="3" y1="4.5" x2="21" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FB923C" />
          <stop offset="100%" stopColor="#C2410C" />
        </linearGradient>
      </defs>
      <rect x="3" y="4.5" width="18" height="16.5" rx="3.2" fill="url(#ic-cal-bg)" />
      <path d="M3 9.2h18" stroke="#FFFFFF" strokeWidth="1.6" />
      <path d="M8 3v3M16 3v3" stroke="#C2410C" strokeWidth="2" strokeLinecap="round" />
      <circle cx="12" cy="15" r="3.2" stroke="#FFFFFF" strokeWidth="1.6" />
      <path d="M12 13.6v1.6l1.1.8" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function ApprovalGateSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-apr-bg" x1="5" y1="3" x2="19" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
      </defs>
      <path d="M12 2.4 4.5 5.4v5.7c0 4.9 3.2 9.2 7.5 10.5 4.3-1.3 7.5-5.6 7.5-10.5V5.4L12 2.4Z" fill="url(#ic-apr-bg)" />
      <path d="m8.8 12.1 2.2 2.2 4.3-4.5" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function DefaultNodeSvg({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ic-def-bg" x1="3" y1="3" x2="21" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#64748B" />
          <stop offset="100%" stopColor="#334155" />
        </linearGradient>
      </defs>
      <rect x="3.5" y="3.5" width="17" height="17" rx="3.8" fill="url(#ic-def-bg)" />
      <circle cx="12" cy="12" r="3" fill="#FFFFFF" />
    </svg>
  );
}

const ICON_MAP: Record<string, ComponentType<IconProps>> = {
  Play: PlaySvg,
  Webhook: WebhookSvg,
  Clock: ClockSvg,
  Activity: ActivitySvg,
  Terminal: SshTerminalSvg,
  Cpu: CpuSvg,
  Database: SqlDatabaseSvg,
  Code2: JavaScriptSvg,
  GitBranch: GitBranchSvg,
  Sliders: SlidersSvg,
  Timer: TimerSvg,
  Globe: GlobeSvg,
  Mail: MailSmtpSvg,
  MessageSquareWarning: SlackTeamsSvg,
  ShieldCheck: ActiveDirectorySvg,
  Shield: SecurityCveSvg,
  Ticket: ItsmJiraGlpiSvg,
  Radar: ZabbixBrandSvg,
  Lock: LockSslSvg,
  ScanSearch: ScanSearchSvg,
  Power: PowerSvg,
  FileText: FileTextSvg,
  Split: SplitSvg,
  Regex: RegexSvg,
  Network: NetworkSvg,
  Telegram: TelegramSvg,
  WhatsApp: WhatsAppSvg,
  Discord: DiscordSvg,
  Docker: DockerSvg,
  GitHub: GitHubSvg,
  ZabbixBrand: ZabbixBrandSvg,
  ActiveDirectory: ActiveDirectorySvg,
  ApiKey: ApiKeySvg,
  FormInput: FormInputSvg,
  ImapMail: ImapMailSvg,
  SubWorkflow: SubWorkflowSvg,
  Microsoft365: Microsoft365Svg,
  Proxmox: ProxmoxSvg,
  StorageBackup: StorageBackupSvg,
  NetworkDevice: NetworkDeviceSvg,
  GeminiAI: GeminiAiSvg,
  Teams: TeamsSvg,
  ApprovalGate: ApprovalGateSvg,
  Cloudflare: CloudflareSvg,
  Kubernetes: KubernetesSvg,
  AWS: AwsSvg,
  Grafana: GrafanaSvg,
  PowerShell: PowerShellSvg,
  GoogleSheets: GoogleSheetsSvg,
  GoogleDrive: GoogleDriveSvg,
  Notion: NotionSvg,
  Trello: TrelloSvg,
  SecurityCve: SecurityCveSvg,
  KeyGen: KeyGenSvg,
  Ntfy: NtfySvg,
  Twilio: TwilioSvg,
  ReportTable: ReportTableSvg,
  FilterData: FilterDataSvg,
  MergeData: MergeDataSvg,
  CalendarCalc: CalendarCalcSvg,
};

export function NodeIcon({ name, className = 'w-5 h-5' }: { name?: string; className?: string }) {
  const Icon = (name && ICON_MAP[name]) || DefaultNodeSvg;
  return <Icon className={className} />;
}
