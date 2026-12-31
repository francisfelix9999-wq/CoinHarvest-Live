export interface UserProfile {
  id: string;
  telegramId: string;
  displayName: string;
  avatarUrl: string | null;
  points: number;
  streakDays: number;
  scoredRounds: number;
  accuracyPct: number;
  playsRemaining: number;
  checkedInToday: boolean;
  qualifiedReferrals: number;
  referralPoints: number;
  referralCode: string;
  tasks: {
    telegramJoined: boolean;
    xFollowed: boolean;
    youtubeSubscribed: boolean;
  };
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  displayName: string;
  points: number;
  isCurrentUser: boolean;
}

export interface RecentRound {
  id: string;
  title: string;
  correct: number;
  total: number;
  pointsEarned: number;
  playedAt: string;
}

export interface Category {
  slug: string;
  name: string;
  questionCount: number;
  icon: string;
}
