import {
  Award,
  BarChart3,
  BookOpen,
  Brain,
  ChefHat,
  Code2,
  Cpu,
  Flame,
  GitBranch,
  Globe,
  GraduationCap,
  Layers,
  Network,
  Rocket,
  Sparkles,
  Sword,
  Terminal,
} from 'lucide-react';

export const ICON_MAP = {
  Code2,
  Github: GitBranch,
  ChefHat,
  Terminal,
  Award,
  Network,
  Brain,
  Cpu,
  BarChart3,
  Sparkles,
  GraduationCap,
  Sword,
  Flame,
  BookOpen,
  Rocket,
  Layers,
  Globe,
};

export function SectionIcon({ name, className = 'w-4 h-4' }) {
  const Icon = ICON_MAP[name] || Sword;
  return <Icon className={className} />;
}
