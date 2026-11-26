export interface Module {
  id: string;
  name: string;
  description: string;
  icon: string;
  href: string;
  status: "planned" | "in-development" | "beta" | "live";
  color: string;
}

export interface NavItem {
  label: string;
  href: string;
}

export interface FooterLinkCategory {
  label: string;
  links: FooterLink[];
}

export interface FooterLink {
  label: string;
  href: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  university: string;
  program: string;
  year: number;
  credits: number;
  role: "student" | "faculty" | "admin" | "alumni";
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  type: "info" | "warning" | "success" | "error";
  author: string;
  publishedAt: string;
  expiresAt?: string;
  priority: "low" | "medium" | "high";
}

export interface QuickAction {
  id: string;
  label: string;
  description: string;
  icon: string;
  href: string;
  color: string;
}

export interface StatCard {
  id: string;
  label: string;
  value: string | number;
  change?: string;
  changeType?: "positive" | "negative" | "neutral";
  icon: string;
  color: string;
}

export interface Contribution {
  id: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  type: "code" | "documentation" | "design" | "community" | "research" | "mentorship";
  title: string;
  description: string;
  module: string;
  creditsEarned: number;
  createdAt: string;
  status: "pending" | "approved" | "rejected";
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  userName: string;
  userAvatar?: string;
  credits: number;
  contributions: number;
  university: string;
}

export interface DashboardData {
  user: User;
  announcements: Announcement[];
  quickActions: QuickAction[];
  stats: StatCard[];
  recentContributions: Contribution[];
  upcomingEvents: Event[];
}

export interface Event {
  id: string;
  title: string;
  description: string;
  startAt: string;
  endAt: string;
  location: string;
  type: "academic" | "social" | "career" | "workshop" | "exam" | "holiday";
  module?: string;
}

export interface ApiResponse<T> {
  data: T | null;
  error: string | null;
  success: boolean;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export type ModuleStatus = Module["status"];
export type UserRole = User["role"];
export type AnnouncementType = Announcement["type"];
export type ContributionType = Contribution["type"];
export type EventType = Event["type"];