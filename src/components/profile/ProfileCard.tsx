"use client";

import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { getInitials } from "@/lib/utils";

export interface ProfileData {
  id: string;
  full_name: string | null;
  username: string | null;
  avatar_url: string | null;
  bio: string | null;
  created_at: string;
  updated_at: string;
}

export function ProfileCard({ profile, isOwnProfile = true, onEdit }: {
  profile: ProfileData;
  isOwnProfile?: boolean;
  onEdit?: () => void;
}) {
  const displayName = profile.full_name ?? "Unnamed User";
  const displayUsername = profile.username ?? "no-username";
  const initials = getInitials(displayName);

  // Determine avatar source: Google avatar_url → initials fallback
  const hasAvatar = !!profile.avatar_url;

  return (
    <Card variant="pixel" padding="lg" className="max-w-2xl mx-auto">
      <CardHeader className="text-center mb-6">
        <div className="relative inline-block mb-4">
          {hasAvatar ? (
            <img
              src={profile.avatar_url!}
              alt=""
              className="w-24 h-24 rounded-[4px] border-4 border-[--color-border] object-cover"
              aria-hidden="true"
            />
          ) : (
            <div
              className="w-24 h-24 rounded-[4px] border-4 border-[--color-border] bg-[--color-primary-accent]/20 flex items-center justify-center font-pixel text-[--color-primary-accent] text-2xl"
              aria-label={displayName}
            >
              {initials}
            </div>
          )}
          {!hasAvatar && (
            <Badge variant="muted" size="sm" className="absolute -bottom-2 -right-2">
              Initials
            </Badge>
          )}
        </div>
        <CardTitle className="font-pixel text-[--color-warm-beige] text-2xl sm:text-3xl mb-2">
          {displayName}
        </CardTitle>
        <div className="flex items-center justify-center gap-2 text-[--color-muted-text] text-sm">
          <span className="font-mono text-[--color-primary-text]">@{displayUsername}</span>
          {isOwnProfile && (
            <Badge variant="info" size="sm">Your Profile</Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {profile.bio && (
          <div className="p-4 rounded-[4px] bg-[--color-card-background] border border-[--color-border]">
            <h3 className="font-medium text-[--color-primary-text] text-sm mb-2">About</h3>
            <p className="text-[--color-muted-text] text-sm leading-relaxed whitespace-pre-wrap">{profile.bio}</p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-4 text-center">
          <div className="p-4 rounded-[4px] border border-[--color-border] bg-[--color-background]/60">
            <p className="font-pixel text-[--color-warm-beige] text-2xl">0</p>
            <p className="text-[--color-muted-text] text-xs">Contributions</p>
          </div>
          <div className="p-4 rounded-[4px] border border-[--color-border] bg-[--color-background]/60">
            <p className="font-pixel text-[--color-warm-beige] text-2xl">0</p>
            <p className="text-[--color-muted-text] text-xs">UniCredits</p>
          </div>
        </div>

        <div className="pt-4 border-t border-[--color-border]">
          <p className="text-[--color-muted-text] text-xs text-center">
            Member since {new Date(profile.created_at).toLocaleDateString("en-US", {
              month: "long",
              year: "numeric",
            })}
          </p>
        </div>
      </CardContent>

      {isOwnProfile && onEdit && (
        <CardFooter className="pt-4">
          <Button variant="primary" size="md" onClick={onEdit} fullWidth className="gap-2">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
            Edit Profile
          </Button>
        </CardFooter>
      )}
    </Card>
  );
}