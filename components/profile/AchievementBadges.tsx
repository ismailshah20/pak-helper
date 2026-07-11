"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Trophy, Star, Target, Zap, Award, BookOpen,
  Briefcase, Code, Users, TrendingUp, Crown, Shield,
  Lock, CheckCircle2, Sparkles, Medal,
} from "lucide-react";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  category: "profile" | "skills" | "experience" | "education" | "social" | "special";
  earned: boolean;
  earnedAt?: string;
  rarity: "common" | "rare" | "epic" | "legendary";
  progress?: { current: number; max: number };
}

interface AchievementBadgesProps {
  achievements: Achievement[];
}

// ─── Constants ───────────────────────────────────────────────────────────────

const ICON_MAP: Record<string, React.ElementType> = {
  trophy: Trophy,
  star: Star,
  target: Target,
  zap: Zap,
  award: Award,
  book: BookOpen,
  briefcase: Briefcase,
  code: Code,
  users: Users,
  trending: TrendingUp,
  crown: Crown,
  shield: Shield,
  sparkles: Sparkles,
  medal: Medal,
};

const RARITY_STYLES: Record<string, { border: string; glow: string; label: string; textColor: string }> = {
  common: {
    border: "border-slate-700/50",
    glow: "shadow-slate-500/10",
    label: "Common",
    textColor: "text-slate-400",
  },
  rare: {
    border: "border-blue-500/30",
    glow: "shadow-blue-500/20",
    label: "Rare",
    textColor: "text-blue-400",
  },
  epic: {
    border: "border-violet-500/30",
    glow: "shadow-violet-500/20",
    label: "Epic",
    textColor: "text-violet-400",
  },
  legendary: {
    border: "border-amber-500/30",
    glow: "shadow-amber-500/20",
    label: "Legendary",
    textColor: "text-amber-400",
  },
};

const CATEGORY_COLORS: Record<string, string> = {
  profile: "from-sky-500/10 to-blue-500/5",
  skills: "from-violet-500/10 to-purple-500/5",
  experience: "from-amber-500/10 to-orange-500/5",
  education: "from-emerald-500/10 to-teal-500/5",
  social: "from-rose-500/10 to-pink-500/5",
  special: "from-indigo-500/10 to-primary/5",
};

// ─── Badge Component ─────────────────────────────────────────────────────────

function BadgeItem({
  achievement,
  index,
}: {
  achievement: Achievement;
  index: number;
}) {
  const [isFlipped, setIsFlipped] = useState(false);
  const Icon = ICON_MAP[achievement.icon] || Trophy;
  const rarity = RARITY_STYLES[achievement.rarity];
  const catColor = CATEGORY_COLORS[achievement.category] || CATEGORY_COLORS.profile;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.8 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay: index * 0.03, type: "spring", stiffness: 200, damping: 18 }}
      className="relative"
      onMouseEnter={() => setIsFlipped(true)}
      onMouseLeave={() => setIsFlipped(false)}
    >
      {/* Card */}
      <div
        className={`relative rounded-xl border ${
          achievement.earned ? rarity.border : "border-slate-700/30 opacity-50"
        } bg-gradient-to-br ${catColor} p-3 text-center transition-all duration-300 hover:shadow-lg ${rarity.glow}`}
      >
        {/* Icon */}
        <div
          className={`w-10 h-10 mx-auto rounded-xl flex items-center justify-center mb-2 ${
            achievement.earned
              ? "bg-gradient-to-br from-white/10 to-white/5"
              : "bg-slate-800/50"
          }`}
        >
          <Icon
            className={`w-5 h-5 ${
              achievement.earned
                ? rarity.textColor
                : "text-slate-600"
            }`}
          />
        </div>

        {/* Title */}
        <p
          className={`text-[10px] font-bold truncate ${
            achievement.earned ? "text-white" : "text-slate-600"
          }`}
        >
          {achievement.title}
        </p>

        {/* Rarity badge */}
        {achievement.earned && (
          <div className="mt-1">
            <span className={`text-[8px] font-bold uppercase tracking-wider ${rarity.textColor}`}>
              {rarity.label}
            </span>
          </div>
        )}

        {/* Progress ring */}
        {!achievement.earned && achievement.progress && (
          <div className="mt-2">
            <div className="h-1 w-full rounded-full bg-slate-700/50 overflow-hidden">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-primary to-accent"
                initial={{ width: 0 }}
                animate={{ width: `${(achievement.progress.current / achievement.progress.max) * 100}%` }}
                transition={{ duration: 0.8, delay: 0.5 }}
              />
            </div>
            <span className="text-[8px] text-slate-600 mt-0.5 block">
              {achievement.progress.current}/{achievement.progress.max}
            </span>
          </div>
        )}

        {/* Lock */}
        {!achievement.earned && !achievement.progress && (
          <div className="mt-1">
            <Lock className="w-3 h-3 text-slate-600 mx-auto" />
          </div>
        )}
      </div>

      {/* Tooltip on hover */}
      <AnimatePresence>
        {isFlipped && (
          <motion.div
            initial={{ opacity: 0, y: 4, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.9 }}
            transition={{ duration: 0.15 }}
            className="absolute -top-2 left-1/2 -translate-x-1/2 -translate-y-full z-20 w-48"
          >
            <div className="glass-card-strong rounded-xl p-3 text-center shadow-xl">
              <p className="text-[11px] font-bold text-white mb-1">{achievement.title}</p>
              <p className="text-[10px] text-text-tertiary leading-relaxed">{achievement.description}</p>
              {achievement.earned && achievement.earnedAt && (
                <p className="text-[9px] text-text-quaternary mt-2">
                  Earned {new Date(achievement.earnedAt).toLocaleDateString("en-PK", { month: "short", day: "numeric", year: "numeric" })}
                </p>
              )}
              {!achievement.earned && achievement.progress && (
                <p className="text-[9px] text-text-quaternary mt-2">
                  Progress: {achievement.progress.current}/{achievement.progress.max}
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ─── Default Achievements ───────────────────────────────────────────────────

export const DEFAULT_ACHIEVEMENTS: Achievement[] = [
  {
    id: "profile-complete",
    title: "Profile Star",
    description: "Complete all profile fields including name, email, phone, and bio.",
    icon: "trophy",
    category: "profile",
    earned: false,
    rarity: "common",
    progress: { current: 0, max: 4 },
  },
  {
    id: "photo-uploaded",
    title: "Looking Good",
    description: "Upload a profile photo to make your profile stand out.",
    icon: "star",
    category: "profile",
    earned: false,
    rarity: "common",
  },
  {
    id: "skills-master",
    title: "Skills Master",
    description: "Add 10 or more skills to showcase your expertise.",
    icon: "zap",
    category: "skills",
    earned: false,
    rarity: "rare",
    progress: { current: 0, max: 10 },
  },
  {
    id: "first-experience",
    title: "Career Starter",
    description: "Add your first work experience entry.",
    icon: "briefcase",
    category: "experience",
    earned: false,
    rarity: "common",
  },
  {
    id: "experience-3",
    title: "Seasoned Pro",
    description: "Add 3 or more work experiences.",
    icon: "briefcase",
    category: "experience",
    earned: false,
    rarity: "rare",
    progress: { current: 0, max: 3 },
  },
  {
    id: "first-education",
    title: "Scholar",
    description: "Add your first education entry.",
    icon: "book",
    category: "education",
    earned: false,
    rarity: "common",
  },
  {
    id: "education-2",
    title: "Lifelong Learner",
    description: "Add 2 or more education entries.",
    icon: "graduation-cap",
    category: "education",
    earned: false,
    rarity: "rare",
    progress: { current: 0, max: 2 },
  },
  {
    id: "first-certificate",
    title: "Certified",
    description: "Add your first certificate.",
    icon: "award",
    category: "skills",
    earned: false,
    rarity: "common",
  },
  {
    id: "certificates-3",
    title: "Certification King",
    description: "Add 3 or more certificates.",
    icon: "medal",
    category: "skills",
    earned: false,
    rarity: "epic",
    progress: { current: 0, max: 3 },
  },
  {
    id: "first-portfolio",
    title: "Showcase",
    description: "Add your first portfolio project.",
    icon: "code",
    category: "experience",
    earned: false,
    rarity: "common",
  },
  {
    id: "resume-80",
    title: "Impressive Resume",
    description: "Achieve a resume score of 80 or higher.",
    icon: "crown",
    category: "profile",
    earned: false,
    rarity: "epic",
    progress: { current: 0, max: 80 },
  },
  {
    id: "resume-100",
    title: "Perfect Score",
    description: "Achieve a perfect 100 resume score.",
    icon: "crown",
    category: "profile",
    earned: false,
    rarity: "legendary",
    progress: { current: 0, max: 100 },
  },
  {
    id: "profile-100",
    title: "Complete Package",
    description: "Reach 100% profile completion.",
    icon: "sparkles",
    category: "profile",
    earned: false,
    rarity: "legendary",
    progress: { current: 0, max: 100 },
  },
  {
    id: "social-links",
    title: "Connected",
    description: "Add LinkedIn and website links to your profile.",
    icon: "users",
    category: "social",
    earned: false,
    rarity: "rare",
    progress: { current: 0, max: 2 },
  },
  {
    id: "special-early",
    title: "Early Adopter",
    description: "You're one of the first users of PakHelper!",
    icon: "shield",
    category: "special",
    earned: false,
    rarity: "legendary",
  },
];

// ─── Main Component ─────────────────────────────────────────────────────────

export default function AchievementBadges({ achievements }: AchievementBadgesProps) {
  const [filter, setFilter] = useState<"all" | "earned" | "locked">("all");

  const earned = achievements.filter((a) => a.earned).length;
  const filtered =
    filter === "all"
      ? achievements
      : filter === "earned"
        ? achievements.filter((a) => a.earned)
        : achievements.filter((a) => !a.earned);

  return (
    <div>
      {/* Stats */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <Trophy className="w-4 h-4 text-amber-400" />
            <span className="text-sm font-bold text-white">
              {earned}/{achievements.length}
            </span>
          </div>
          <span className="text-xs text-text-tertiary">Achievements</span>
        </div>

        {/* Filters */}
        <div className="flex gap-1">
          {(["all", "earned", "locked"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-2.5 py-1 text-[10px] font-bold rounded-lg transition-all ${
                filter === f
                  ? "bg-primary/15 text-primary border border-primary/20"
                  : "text-text-quaternary hover:text-text-secondary border border-transparent"
              }`}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Badge grid */}
      <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 gap-2">
        <AnimatePresence mode="popLayout">
          {filtered.map((achievement, i) => (
            <BadgeItem key={achievement.id} achievement={achievement} index={i} />
          ))}
        </AnimatePresence>
      </div>

      {filtered.length === 0 && (
        <div className="flex flex-col items-center justify-center py-8 text-center">
          <div className="w-10 h-10 rounded-full bg-slate-800/50 flex items-center justify-center mb-2">
            <Trophy className="w-5 h-5 text-slate-600" />
          </div>
          <p className="text-xs text-slate-500">
            {filter === "earned" ? "No achievements earned yet. Complete your profile to earn badges!" : "No locked achievements."}
          </p>
        </div>
      )}
    </div>
  );
}
