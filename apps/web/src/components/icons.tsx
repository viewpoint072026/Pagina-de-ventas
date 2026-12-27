/** Iconos de línea fina (1.5px) dibujados a mano para no añadir dependencias. */
type P = { className?: string; strokeWidth?: number };
const base = (d: React.ReactNode) =>
  function Icon({ className = "h-5 w-5", strokeWidth = 1.5 }: P) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
        {d}
      </svg>
    );
  };

export const SearchIcon = base(<><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>);
export const BagIcon = base(<><path d="M5 8h14l-1 12H6L5 8Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></>);
export const UserIcon = base(<><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></>);
export const HeartIcon = base(<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" />);
export const MenuIcon = base(<><path d="M4 7h16" /><path d="M4 12h16" /><path d="M4 17h10" /></>);
export const CloseIcon = base(<><path d="M6 6l12 12" /><path d="M18 6 6 18" /></>);
export const ArrowRight = base(<><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></>);
export const ArrowLeft = base(<><path d="M19 12H5" /><path d="m11 18-6-6 6-6" /></>);
export const ChevronDown = base(<path d="m6 9 6 6 6-6" />);
export const ChevronRight = base(<path d="m9 6 6 6-6 6" />);
export const ChevronLeft = base(<path d="m15 6-6 6 6 6" />);
export const PlusIcon = base(<><path d="M12 5v14" /><path d="M5 12h14" /></>);
export const MinusIcon = base(<path d="M5 12h14" />);
export const TruckIcon = base(<><path d="M3 6h11v10H3z" /><path d="M14 10h4l3 3v3h-7" /><circle cx="7" cy="18" r="1.6" /><circle cx="17" cy="18" r="1.6" /></>);
export const ReturnIcon = base(<><path d="M9 14 4 9l5-5" /><path d="M4 9h11a5 5 0 0 1 0 10h-3" /></>);
export const ShieldIcon = base(<><path d="M12 3 5 6v6c0 4 3 7.5 7 9 4-1.5 7-5 7-9V6l-7-3Z" /><path d="m9 12 2 2 4-4" /></>);
export const CardIcon = base(<><rect x="3" y="6" width="18" height="13" rx="1.5" /><path d="M3 10h18" /><path d="M7 15h3" /></>);
export const StarIcon = ({ className = "h-4 w-4", filled = true }: { className?: string; filled?: boolean }) => (
  <svg viewBox="0 0 24 24" className={className} fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth={1.4} aria-hidden="true">
    <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9L12 3.5Z" />
  </svg>
);
export const FilterIcon = base(<><path d="M4 6h16" /><path d="M7 12h10" /><path d="M10 18h4" /></>);
export const TrashIcon = base(<><path d="M4 7h16" /><path d="M9 7V4h6v3" /><path d="M6 7l1 13h10l1-13" /></>);
export const CheckIcon = base(<path d="m5 12 4.5 4.5L19 7" />);
export const ZoomIcon = base(<><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /><path d="M11 8v6" /><path d="M8 11h6" /></>);
export const MailIcon = base(<><rect x="3" y="5" width="18" height="14" rx="1.5" /><path d="m3 7 9 6 9-6" /></>);
export const PhoneIcon = base(<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1Z" />);
export const PinIcon = base(<><path d="M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12Z" /><circle cx="12" cy="9" r="2.5" /></>);
export const LogoutIcon = base(<><path d="M15 4h4v16h-4" /><path d="M10 8l-4 4 4 4" /><path d="M6 12h10" /></>);
export const GridIcon = base(<><rect x="4" y="4" width="7" height="7" /><rect x="13" y="4" width="7" height="7" /><rect x="4" y="13" width="7" height="7" /><rect x="13" y="13" width="7" height="7" /></>);
export const BoxIcon = base(<><path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5v-9Z" /><path d="m3 7.5 9 4.5 9-4.5" /><path d="M12 12v9" /></>);
export const TagIcon = base(<><path d="M3 12V4h8l10 10-8 8L3 12Z" /><circle cx="7.5" cy="7.5" r="1.5" /></>);
export const UsersIcon = base(<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c1-3.5 3.5-5 6.5-5s5.5 1.5 6.5 5" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7" /><path d="M18 15c2 .6 3 2.2 3.5 5" /></>);
export const ChartIcon = base(<><path d="M4 20V4" /><path d="M4 20h16" /><path d="M8 16v-5" /><path d="M12 16V8" /><path d="M16 16v-3" /></>);
export const LayersIcon = base(<><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 13 9 5 9-5" /></>);
export const UploadIcon = base(<><path d="M12 16V4" /><path d="m7 9 5-5 5 5" /><path d="M4 20h16" /></>);
export const ChatIcon = base(<path d="M4 5h16v11H8l-4 4V5Z" />);
export const EyeIcon = base(<><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>);
