"use client";

import { useState, useEffect, useCallback, FormEvent, ChangeEvent } from "react";
import { Card, CardHeader, CardTitle, CardFooter } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { createClient } from "@/lib/supabase/client";
import { cn, getInitials } from "@/lib/utils";

export interface ProfileFormData {
  full_name: string;
  username: string;
  bio: string;
}

export interface ProfileFormProps {
  initialData: ProfileFormData;
  avatarUrl: string | null;
  onSuccess?: () => void;
  onCancel?: () => void;
}

const USERNAME_REGEX = /^[a-z0-9_]{3,30}$/i;
const USERNAME_MAX_LENGTH = 30;
const FULL_NAME_MAX_LENGTH = 100;
const BIO_MAX_LENGTH = 500;

export function ProfileForm({ initialData, avatarUrl, onSuccess, onCancel }: ProfileFormProps) {
  const [formData, setFormData] = useState<ProfileFormData>(initialData);
  const [errors, setErrors] = useState<Partial<Record<keyof ProfileFormData, string | undefined>>>({});
  const [touched, setTouched] = useState<Partial<Record<keyof ProfileFormData, boolean>>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [usernameChecking, setUsernameChecking] = useState(false);
  const [usernameAvailable, setUsernameAvailable] = useState<boolean | null>(null);
  const [usernameCheckAbortController, setUsernameCheckAbortController] = useState<AbortController | null>(null);
  const supabase = createClient();

  // Validate full name
  const validateFullName = (value: string): string | undefined => {
    const trimmed = value.trim();
    if (!trimmed) return "Full name is required";
    if (trimmed.length > FULL_NAME_MAX_LENGTH) return `Full name must be ${FULL_NAME_MAX_LENGTH} characters or less`;
    return undefined;
  };

  // Validate username
  const validateUsername = (value: string): string | undefined => {
    const trimmed = value.trim();
    if (!trimmed) return "Username is required";
    if (trimmed.length < 3) return "Username must be at least 3 characters";
    if (trimmed.length > USERNAME_MAX_LENGTH) return `Username must be ${USERNAME_MAX_LENGTH} characters or less`;
    if (!USERNAME_REGEX.test(trimmed)) return "Username can only contain letters, numbers, and underscores";
    if (trimmed.startsWith("_") || trimmed.endsWith("_")) return "Username cannot start or end with underscore";
    if (trimmed.includes("__")) return "Username cannot contain consecutive underscores";
    return undefined;
  };

  // Validate bio
  const validateBio = (value: string): string | undefined => {
    if (value.length > BIO_MAX_LENGTH) return `Bio must be ${BIO_MAX_LENGTH} characters or less`;
    return undefined;
  };

  const checkUsernameAvailability = useCallback(async (username: string) => {
    if (usernameCheckAbortController) {
      usernameCheckAbortController.abort();
    }
    const controller = new AbortController();
    setUsernameCheckAbortController(controller);

    setUsernameChecking(true);
    setUsernameAvailable(null);

    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("id")
        .eq("username", username)
        .single();

      if (controller.signal.aborted) return;

      if (error && error.code !== "PGRST116") {
        // PGRST116 = no rows found (which means username is available)
        throw error;
      }

      setUsernameAvailable(!data); // available if no profile found
    } catch (err) {
      if (controller.signal.aborted) return;
      if (err instanceof Error && err.name === "AbortError") return;
      setUsernameAvailable(false);
    } finally {
      if (!controller.signal.aborted) {
        setUsernameChecking(false);
      }
    }
  }, [supabase]);

  // Debounced username check
  useEffect(() => {
    const trimmed = formData.username.trim();
    const error = validateUsername(trimmed);

    if (error || trimmed === initialData.username) {
      // Defer state updates to avoid synchronous setState in effect
      setTimeout(() => {
        setUsernameAvailable(trimmed === initialData.username ? true : null);
        setUsernameChecking(false);
      }, 0);
      return;
    }

    const timer = setTimeout(() => {
      checkUsernameAvailability(trimmed);
    }, 300);

    return () => clearTimeout(timer);
  }, [formData.username, initialData.username, checkUsernameAvailability]);

  const handleChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    setTouched(prev => ({ ...prev, [name]: true }));

    // Clear error on change
    if (errors[name as keyof ProfileFormData]) {
      setErrors(prev => ({ ...prev, [name]: undefined }));
    }
  };

  const handleBlur = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setTouched(prev => ({ ...prev, [name]: true }));

    let error: string | undefined;
    switch (name) {
      case "full_name":
        error = validateFullName(value);
        break;
      case "username":
        error = validateUsername(value);
        break;
      case "bio":
        error = validateBio(value);
        break;
    }
    setErrors(prev => ({ ...prev, [name]: error }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    // Validate all fields
    const newErrors: Partial<Record<keyof ProfileFormData, string | undefined>> = {};
    newErrors.full_name = validateFullName(formData.full_name);
    newErrors.username = validateUsername(formData.username);
    newErrors.bio = validateBio(formData.bio);

    if (newErrors.full_name || newErrors.username || newErrors.bio) {
      setErrors(newErrors);
      setTouched({ full_name: true, username: true, bio: true });
      return;
    }

    // Check username availability one final time
    if (usernameAvailable === false || usernameChecking) {
      setSubmitError("Username is not available. Please choose a different one.");
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error("Authentication required");
      }

      // Update profile - RLS ensures user can only update their own
      const { error: updateError } = await supabase
        .from("profiles")
        .update({
          full_name: formData.full_name.trim() || null,
          username: formData.username.trim(),
          bio: formData.bio.trim() || null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", user.id);

      if (updateError) {
        if (updateError.code === "23505") { // unique_violation
          throw new Error("This username is already taken. Please choose another.");
        }
        throw updateError;
      }

      onSuccess?.();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Failed to update profile. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = () => {
    setFormData(initialData);
    setErrors({} as Partial<Record<keyof ProfileFormData, string | undefined>>);
    setTouched({});
    setSubmitError(null);
    setUsernameAvailable(null);
    onCancel?.();
  };

  const displayName = formData.full_name.trim() || "Unnamed User";
  const initials = getInitials(displayName);
  const hasAvatar = !!avatarUrl;

  return (
    <Card variant="pixel" padding="lg" className="max-w-2xl mx-auto">
      <CardHeader className="text-center mb-6">
        <div className="relative inline-block mb-4">
          {hasAvatar ? (
            <img
              src={avatarUrl}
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
        </div>
        <CardTitle className="font-pixel text-[--color-warm-beige] text-2xl sm:text-3xl mb-2">
          Edit Profile
        </CardTitle>
        <p className="text-[--color-muted-text] text-sm">
          Update your public profile information. Your username must be unique.
        </p>
      </CardHeader>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Full Name */}
        <div>
          <label htmlFor="full_name" className="block text-sm font-medium text-[--color-primary-text] mb-1.5">
            Full Name <span className="text-[--color-error]" aria-hidden="true">*</span>
          </label>
          <input
            type="text"
            id="full_name"
            name="full_name"
            value={formData.full_name}
            onChange={handleChange}
            onBlur={handleBlur}
            maxLength={FULL_NAME_MAX_LENGTH}
            className={cn(
              "w-full px-4 py-2.5 rounded-[4px] border bg-[--color-background] text-[--color-primary-text] placeholder-[--color-muted-text] transition-all",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[--color-focus-ring] focus-visible:ring-offset-2 focus-visible:ring-offset-[--color-background]",
              touched.full_name && errors.full_name
                ? "border-[--color-error] focus-visible:ring-[--color-error]"
                : "border-[--color-border] hover:border-[--color-border-hover]"
            )}
            aria-invalid={touched.full_name && !!errors.full_name}
            aria-describedby={touched.full_name && errors.full_name ? "full_name-error" : undefined}
            disabled={submitting}
          />
          {touched.full_name && errors.full_name && (
            <p id="full_name-error" className="mt-1.5 text-sm text-[--color-error]" role="alert">
              {errors.full_name}
            </p>
          )}
          <p className="mt-1 text-xs text-[--color-muted-text] text-right">
            {formData.full_name.length}/{FULL_NAME_MAX_LENGTH}
          </p>
        </div>

        {/* Username */}
        <div>
          <label htmlFor="username" className="block text-sm font-medium text-[--color-primary-text] mb-1.5">
            Username <span className="text-[--color-error]" aria-hidden="true">*</span>
          </label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[--color-muted-text] font-mono text-sm" aria-hidden="true">@</span>
            <input
              type="text"
              id="username"
              name="username"
              value={formData.username}
              onChange={handleChange}
              onBlur={handleBlur}
              maxLength={USERNAME_MAX_LENGTH}
              className={cn(
                "w-full pl-8 pr-4 py-2.5 rounded-[4px] border bg-[--color-background] text-[--color-primary-text] placeholder-[--color-muted-text] font-mono transition-all",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[--color-focus-ring] focus-visible:ring-offset-2 focus-visible:ring-offset-[--color-background]",
                usernameChecking
                  ? "border-[--color-info] focus-visible:ring-[--color-info]"
                  : touched.username && errors.username
                  ? "border-[--color-error] focus-visible:ring-[--color-error]"
                  : usernameAvailable === false
                  ? "border-[--color-error] focus-visible:ring-[--color-error]"
                  : usernameAvailable === true
                  ? "border-[--color-success] focus-visible:ring-[--color-success]"
                  : "border-[--color-border] hover:border-[--color-border-hover]"
              )}
              aria-invalid={touched.username && !!errors.username}
              aria-describedby={touched.username && errors.username ? "username-error" : usernameAvailable === false ? "username-taken" : undefined}
              disabled={submitting || usernameChecking}
            />
            {usernameChecking && (
              <div className="absolute right-3 top-1/2 -translate-y-1/2" aria-hidden="true">
                <svg className="animate-spin w-5 h-5 text-[--color-info]" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
              </div>
            )}
            {usernameAvailable === true && !usernameChecking && (
              <svg className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[--color-success]" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
            )}
            {usernameAvailable === false && !usernameChecking && (
              <svg className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[--color-error]" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
            )}
          </div>
          {touched.username && errors.username && (
            <p id="username-error" className="mt-1.5 text-sm text-[--color-error]" role="alert">
              {errors.username}
            </p>
          )}
          {usernameAvailable === false && !usernameChecking && !errors.username && (
            <p id="username-taken" className="mt-1.5 text-sm text-[--color-error]" role="alert">
              This username is already taken
            </p>
          )}
          <p className="mt-1 text-xs text-[--color-muted-text] text-right">
            {formData.username.length}/{USERNAME_MAX_LENGTH} · Letters, numbers, underscores only
          </p>
        </div>

        {/* Bio */}
        <div>
          <label htmlFor="bio" className="block text-sm font-medium text-[--color-primary-text] mb-1.5">
            Bio
          </label>
          <textarea
            id="bio"
            name="bio"
            value={formData.bio}
            onChange={handleChange}
            onBlur={handleBlur}
            maxLength={BIO_MAX_LENGTH}
            rows={4}
            className={cn(
              "w-full px-4 py-2.5 rounded-[4px] border bg-[--color-background] text-[--color-primary-text] placeholder-[--color-muted-text] resize-y transition-all",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[--color-focus-ring] focus-visible:ring-offset-2 focus-visible:ring-offset-[--color-background]",
              touched.bio && errors.bio
                ? "border-[--color-error] focus-visible:ring-[--color-error]"
                : "border-[--color-border] hover:border-[--color-border-hover]"
            )}
            aria-invalid={touched.bio && !!errors.bio}
            aria-describedby={touched.bio && errors.bio ? "bio-error" : undefined}
            disabled={submitting}
            placeholder="Tell others about yourself..."
          />
          {touched.bio && errors.bio && (
            <p id="bio-error" className="mt-1.5 text-sm text-[--color-error]" role="alert">
              {errors.bio}
            </p>
          )}
          <p className="mt-1 text-xs text-[--color-muted-text] text-right">
            {formData.bio.length}/{BIO_MAX_LENGTH}
          </p>
        </div>

        {/* Submit Error */}
        {submitError && (
          <div className="p-3 rounded-[4px] bg-[--color-error]/10 border border-[--color-error]/30 text-[--color-error] text-sm" role="alert">
            {submitError}
          </div>
        )}

        {/* Actions */}
        <CardFooter className="flex flex-col sm:flex-row gap-3 pt-4">
          <Button type="submit" variant="primary" size="md" loading={submitting} disabled={submitting} className="sm:flex-1">
            Save Changes
          </Button>
          <Button type="button" variant="secondary" size="md" onClick={handleCancel} disabled={submitting} className="sm:flex-1">
            Cancel
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}