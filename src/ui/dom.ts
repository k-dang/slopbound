import {
  Backpack,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  CornerUpLeft,
  Crosshair,
  Maximize,
  Menu,
  Minimize,
  Flag,
  Globe,
  House,
  Link,
  Plus,
  RefreshCw,
  UserRound,
  Zap,
  Play,
  Shield,
  Shirt,
  Swords,
  Timer,
  Users,
  Volume2,
  VolumeX,
  X,
  createIcons,
} from 'lucide'

export const byId = (id: string) => document.getElementById(id)!

export function read(key: string) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export function save(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* Private browsing may disable storage. */
  }
}

export function icons() {
  createIcons({
    icons: {
      Backpack,
      ChevronDown,
      ChevronLeft,
      ChevronRight,
      CircleHelp,
      CornerUpLeft,
      Crosshair,
      Maximize,
      Menu,
      Minimize,
      Flag,
      Globe,
      House,
      Link,
      Plus,
      RefreshCw,
      UserRound,
      Zap,
      Play,
      Shield,
      Shirt,
      Swords,
      Timer,
      Users,
      Volume2,
      VolumeX,
      X,
    },
    attrs: { 'aria-hidden': 'true', 'stroke-width': 2.6 },
  })
}

export function text(el: HTMLElement, value: string) {
  if (el.textContent !== value) el.textContent = value
}
