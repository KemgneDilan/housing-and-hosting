// Registre d'icônes : la configuration référence des icônes par NOM
// (sérialisable), le composant <Icon> les résout.
import {
  ArrowRight, BadgeCheck, Bath, Bed, BedDouble, CalendarDays, Check, ChevronDown, Compass, ConciergeBell, FileCheck, Heart, Hotel, House, Key, LayoutGrid, LogIn, LogOut, Mail, MapPin, Maximize, Menu, Search, Shield, SlidersHorizontal, Sparkles, Star, User, Users, Utensils, Wifi, X, Zap, AlertCircle, Loader2, Lock, Repeat, Bell, Moon, Sun, Globe, Coins, MessageSquare, Wallet, Send, Trash2, Pencil, Plus, BarChart3, Building2, Settings, Upload, Clock, Download, Phone, Map, ChevronLeft, ChevronRight, Share2, Crown, Eye, CreditCard, Smartphone, Banknote, FileText,
} from "lucide-react";

const ICONS = {
  "bell": Bell, "moon": Moon, "sun": Sun, "globe": Globe, "coins": Coins, "message": MessageSquare, "wallet": Wallet, "send": Send, "trash": Trash2, "edit": Pencil, "plus": Plus, "chart": BarChart3, "building": Building2, "settings": Settings, "upload": Upload, "clock": Clock, "download": Download, "phone": Phone, "map": Map, "left": ChevronLeft, "right": ChevronRight, "share": Share2, "crown": Crown, "eye": Eye, "credit-card": CreditCard, "smartphone": Smartphone, "banknote": Banknote, "file": FileText,
  "arrow-right": ArrowRight,
  "badge-check": BadgeCheck,
  bath: Bath,
  bed: Bed,
  "bed-double": BedDouble,
  calendar: CalendarDays,
  check: Check,
  "chevron-down": ChevronDown,
  compass: Compass,
  concierge: ConciergeBell,
  "file-check": FileCheck,
  heart: Heart,
  hotel: Hotel,
  house: House,
  key: Key,
  grid: LayoutGrid,
  login: LogIn,
  logout: LogOut,
  mail: Mail,
  pin: MapPin,
  surface: Maximize,
  menu: Menu,
  search: Search,
  shield: Shield,
  filters: SlidersHorizontal,
  sparkles: Sparkles,
  star: Star,
  user: User,
  users: Users,
  utensils: Utensils,
  wifi: Wifi,
  x: X,
  zap: Zap,
  alert: AlertCircle,
  loader: Loader2,
  lock: Lock,
  repeat: Repeat,
};

export function Icon({ name, ...props }) {
  const Cmp = ICONS[name];
  return <Cmp aria-hidden="true" size={18} strokeWidth={1.8} {...props} />;
}
