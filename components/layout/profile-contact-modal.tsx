"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSingleFormError } from "@/hooks/use-single-form-error";
import {
  Camera,
  CircleNotch,
  Eye,
  EyeSlash,
  Key,
  Phone,
  Trash,
  UserCircle,
  WarningCircle,
} from "@phosphor-icons/react/dist/ssr";
import { toast } from "@/lib/toast";
import { formatPhContactNumber } from "@/lib/format-phone";
import { Button } from "@/components/ui/button";
import {
  notifyOwnAvatarUpdated,
  UserAvatar,
} from "@/components/shared/user-avatar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  changeOwnPasswordAction,
  removeOwnAvatarAction,
  updateOwnContactAction,
  uploadOwnAvatarAction,
} from "@/actions/auth.actions";
import {
  ALLOWED_AVATAR_MIME_TYPES,
  AVATAR_MAX_BYTES,
  changeOwnPasswordSchema,
  updateOwnContactSchema,
  type ChangeOwnPasswordInput,
  type UpdateOwnContactInput,
} from "@/schemas/profile.schema";
import type { TopHeaderUser } from "@/types/dashboard.types";

export type ProfileModalTab = "contact" | "password";

interface ProfileContactModalProps {
  user: TopHeaderUser;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultTab?: ProfileModalTab;
  passwordOnly?: boolean;
}

/**
 * Compact account settings dialog allowing any signed-in user to update
 * their contact number or change their account password.
 */
export function ProfileContactModal({
  user,
  open,
  onOpenChange,
  defaultTab = "contact",
  passwordOnly = false,
}: ProfileContactModalProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [tabOverride, setTabOverride] = useState<ProfileModalTab | null>(null);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordAlert, setPasswordAlert] = useState<string | null>(null);
  const [avatarOverride, setAvatarOverride] = useState<string | null | undefined>(
    undefined
  );
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [isAvatarUpdating, setIsAvatarUpdating] = useState(false);

  const activeTab = passwordOnly ? "password" : (tabOverride ?? defaultTab);
  const avatarUrlState =
    avatarOverride !== undefined ? avatarOverride : (user.avatarUrl ?? null);

  const contactForm = useForm<UpdateOwnContactInput>({
    resolver: zodResolver(updateOwnContactSchema),
    mode: "onTouched",
    values: {
      contactNumber: user.contactNumber || "",
    },
  });
  useSingleFormError(contactForm);

  const passwordForm = useForm<ChangeOwnPasswordInput>({
    resolver: zodResolver(changeOwnPasswordSchema),
    mode: "onTouched",
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });
  useSingleFormError(passwordForm);

  const isContactSubmitting = contactForm.formState.isSubmitting;
  const isPasswordSubmitting = passwordForm.formState.isSubmitting;
  const isBusy = isContactSubmitting || isPasswordSubmitting || isAvatarUpdating;

  const handleAvatarSelected = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setAvatarError(null);

    if (
      !ALLOWED_AVATAR_MIME_TYPES.includes(
        file.type as (typeof ALLOWED_AVATAR_MIME_TYPES)[number]
      )
    ) {
      setAvatarError("Upload a JPG, PNG, or WEBP profile picture.");
      return;
    }

    if (file.size > AVATAR_MAX_BYTES) {
      setAvatarError("Profile picture must be 2 MB or smaller.");
      return;
    }

    setIsAvatarUpdating(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await uploadOwnAvatarAction(formData);
      if (!res.success) {
        const msg = res.error || "Unable to update profile picture.";
        setAvatarError(msg);
        toast.error("Upload Failed", { description: msg });
        return;
      }

      setAvatarOverride(res.avatarUrl ?? null);
      notifyOwnAvatarUpdated(
        user.employeeId || user.email,
        res.avatarUrl ?? null
      );
      toast.success("Profile Picture Updated", {
        description: res.message || "Your profile photo has been saved.",
      });
      router.refresh();
    } catch {
      const msg = "Unable to upload profile picture right now.";
      setAvatarError(msg);
      toast.error("Upload Failed", { description: msg });
    } finally {
      setIsAvatarUpdating(false);
    }
  };

  const handleAvatarRemove = async () => {
    setAvatarError(null);
    setIsAvatarUpdating(true);
    try {
      const res = await removeOwnAvatarAction();
      if (!res.success) {
        const msg = res.error || "Unable to remove profile picture.";
        setAvatarError(msg);
        toast.error("Remove Failed", { description: msg });
        return;
      }
      setAvatarOverride(null);
      notifyOwnAvatarUpdated(user.employeeId || user.email, null);
      toast.success("Profile Picture Removed", {
        description: res.message || "Profile picture reset to initials.",
      });
      router.refresh();
    } catch {
      const msg = "Unable to remove profile picture right now.";
      setAvatarError(msg);
      toast.error("Remove Failed", { description: msg });
    } finally {
      setIsAvatarUpdating(false);
    }
  };

  const handleClose = (nextOpen: boolean) => {
    if (!nextOpen) {
      contactForm.clearErrors();
      passwordForm.reset();
      setTabOverride(null);
      setPasswordAlert(null);
      setAvatarOverride(undefined);
      setAvatarError(null);
      setShowCurrentPassword(false);
      setShowNewPassword(false);
      setShowConfirmPassword(false);
    }
    onOpenChange(nextOpen);
  };

  const handleContactSubmit = contactForm.handleSubmit(
    async (values) => {
      const res = await updateOwnContactAction(values);
      if (!res.success) {
        contactForm.setError("contactNumber", {
          type: "server",
          message: res.error || "Unable to update contact number.",
        });
        contactForm.setFocus("contactNumber");
        toast.error("Update Failed", {
          description: res.error || "Unable to save contact number.",
        });
        return;
      }

      toast.success("Contact Updated", { description: res.message });
      handleClose(false);
      router.refresh();
    },
    (errors) => {
      const firstField = Object.keys(errors)[0] as
        | keyof UpdateOwnContactInput
        | undefined;
      if (firstField) {
        contactForm.setFocus(firstField);
      }
    }
  );

  const handlePasswordSubmit = passwordForm.handleSubmit(
    async (values) => {
      setPasswordAlert(null);
      const res = await changeOwnPasswordAction(values);
      if (!res.success) {
        if (res.fieldError) {
          passwordForm.setError(res.fieldError.field, {
            type: "server",
            message: res.fieldError.message,
          });
          passwordForm.setFocus(res.fieldError.field);
        } else {
          setPasswordAlert(
            res.error || "Unable to update your password right now."
          );
        }
        toast.error("Password Update Failed", {
          description: res.error || "Check your password fields and try again.",
        });
        return;
      }

      toast.success("Password Updated", {
        description: res.message || "Your account password has been updated.",
      });
      handleClose(false);
      router.refresh();
    },
    (errors) => {
      const firstField = Object.keys(errors)[0] as
        | keyof ChangeOwnPasswordInput
        | undefined;
      if (firstField) {
        passwordForm.setFocus(firstField);
      }
    }
  );

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold">
            {passwordOnly ? (
              <Key className="size-5 text-primary shrink-0" />
            ) : (
              <UserCircle className="size-5 text-primary shrink-0" />
            )}
            <span>
              {passwordOnly
                ? "Change Account Password"
                : "Profile & Account Security"}
            </span>
          </DialogTitle>
          <DialogDescription className="text-xs">
            {passwordOnly
              ? "Update your sign-in password for security."
              : "Manage your provincial contact details and sign-in password."}
          </DialogDescription>
        </DialogHeader>

        {!passwordOnly && (
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-muted border border-border">
            <button
              type="button"
              onClick={() => setTabOverride("contact")}
              disabled={isBusy}
              className={`h-9 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${activeTab === "contact"
                ? "bg-card text-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground"
                }`}
            >
              <Phone className="size-4 shrink-0" />
              <span>Profile &amp; Contact</span>
            </button>

            <button
              type="button"
              onClick={() => setTabOverride("password")}
              disabled={isBusy}
              className={`h-9 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${activeTab === "password"
                ? "bg-card text-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground"
                }`}
            >
              <Key className="size-4 shrink-0" />
              <span>Change Password</span>
            </button>
          </div>
        )}

        {activeTab === "contact" ? (
          <div className="space-y-4 text-xs">
            {/* Profile Picture Upload */}
            <div className="p-3 rounded-lg border border-border bg-card flex items-center gap-4">
              <UserAvatar
                name={user.name}
                avatarText={user.avatarText}
                avatarUrl={avatarUrlState}
                className="size-16 text-lg border border-border shadow-xs"
                fallbackClassName="bg-primary text-primary-foreground"
              />
              <div className="flex-1 min-w-0 space-y-2">
                <div>
                  <p className="text-xs font-bold text-foreground">
                    Profile Picture
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    JPG, PNG, or WEBP &bull; Max 2 MB
                  </p>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleAvatarSelected}
                  disabled={isBusy}
                  className="hidden"
                />

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isBusy}
                    onClick={() => fileInputRef.current?.click()}
                    className="h-8 px-3 text-xs font-semibold gap-1.5 cursor-pointer"
                  >
                    {isAvatarUpdating ? (
                      <CircleNotch className="size-3.5 animate-spin" />
                    ) : (
                      <Camera className="size-3.5" />
                    )}
                    <span>{avatarUrlState ? "Change Photo" : "Upload Photo"}</span>
                  </Button>

                  {avatarUrlState && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isBusy}
                      onClick={handleAvatarRemove}
                      className="h-8 px-2.5 text-xs font-semibold text-destructive hover:text-destructive hover:bg-destructive/10 gap-1 cursor-pointer"
                    >
                      <Trash className="size-3.5" />
                      <span>Remove</span>
                    </Button>
                  )}
                </div>

                {avatarError && (
                  <p className="text-xs font-medium text-destructive">
                    {avatarError}
                  </p>
                )}
              </div>
            </div>

            <div className="p-3 rounded-lg border border-border bg-muted/30 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <p className="text-muted-foreground font-medium">Full Name</p>
                <p className="font-semibold text-foreground">{user.name}</p>
              </div>
              <div className="space-y-1">
                <p className="text-muted-foreground font-medium">Employee ID</p>
                <p className="font-mono font-semibold text-foreground">
                  {user.employeeId || "—"}
                </p>
              </div>
              <div className="space-y-1 sm:col-span-2">
                <p className="text-muted-foreground font-medium">Assigned Office</p>
                <p className="font-semibold text-foreground">
                  {user.capitolOffice || "Provincial Capitol"}
                  {user.position ? ` • ${user.position}` : ""}
                </p>
              </div>
              <div className="space-y-1 sm:col-span-2">
                <p className="text-muted-foreground font-medium">Official Email</p>
                <p className="font-mono text-foreground break-all">
                  {user.email || "—"}
                </p>
              </div>
            </div>

            <Form {...contactForm}>
              <form
                id="profile-contact-form"
                onSubmit={handleContactSubmit}
                noValidate
                className="space-y-4"
              >
                <FormField
                  control={contactForm.control}
                  name="contactNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-bold">
                        Contact Number <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          type="tel"
                          placeholder="09XX-XXX-XXXX"
                          onChange={(e) => {
                            field.onChange(formatPhContactNumber(e.target.value));
                          }}
                          className="h-10 text-xs font-mono"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </form>
            </Form>
          </div>
        ) : (
          <div className="space-y-4 text-xs">
            {passwordAlert && (
              <div
                role="alert"
                className="p-3 rounded-lg border border-destructive/30 bg-destructive/10 text-destructive flex items-start gap-2"
              >
                <WarningCircle className="size-4 shrink-0 mt-0.5" />
                <p className="text-xs font-medium">{passwordAlert}</p>
              </div>
            )}

            <Form {...passwordForm}>
              <form
                id="profile-password-form"
                onSubmit={handlePasswordSubmit}
                noValidate
                className="space-y-3"
              >
                <FormField
                  control={passwordForm.control}
                  name="currentPassword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-bold">
                        Current Password <span className="text-destructive">*</span>
                      </FormLabel>
                      <div className="relative flex items-center">
                        <FormControl>
                          <Input
                            {...field}
                            type={showCurrentPassword ? "text" : "password"}
                            autoComplete="current-password"
                            maxLength={128}
                            placeholder="Enter current password"
                            className="h-10 pr-10 text-xs"
                          />
                        </FormControl>
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => setShowCurrentPassword((prev) => !prev)}
                          aria-label={
                            showCurrentPassword
                              ? "Hide current password"
                              : "Show current password"
                          }
                          className="absolute right-0 top-0 h-10 w-10 flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"
                        >
                          {showCurrentPassword ? (
                            <EyeSlash className="size-4" />
                          ) : (
                            <Eye className="size-4" />
                          )}
                        </button>
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={passwordForm.control}
                  name="newPassword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-bold">
                        New Password <span className="text-destructive">*</span>
                      </FormLabel>
                      <div className="relative flex items-center">
                        <FormControl>
                          <Input
                            {...field}
                            type={showNewPassword ? "text" : "password"}
                            autoComplete="new-password"
                            maxLength={128}
                            placeholder="Minimum 8 characters"
                            className="h-10 pr-10 text-xs"
                          />
                        </FormControl>
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => setShowNewPassword((prev) => !prev)}
                          aria-label={
                            showNewPassword
                              ? "Hide new password"
                              : "Show new password"
                          }
                          className="absolute right-0 top-0 h-10 w-10 flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"
                        >
                          {showNewPassword ? (
                            <EyeSlash className="size-4" />
                          ) : (
                            <Eye className="size-4" />
                          )}
                        </button>
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={passwordForm.control}
                  name="confirmPassword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-bold">
                        Confirm New Password{" "}
                        <span className="text-destructive">*</span>
                      </FormLabel>
                      <div className="relative flex items-center">
                        <FormControl>
                          <Input
                            {...field}
                            type={showConfirmPassword ? "text" : "password"}
                            autoComplete="new-password"
                            maxLength={128}
                            placeholder="Re-enter new password"
                            className="h-10 pr-10 text-xs"
                          />
                        </FormControl>
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() =>
                            setShowConfirmPassword((prev) => !prev)
                          }
                          aria-label={
                            showConfirmPassword
                              ? "Hide password confirmation"
                              : "Show password confirmation"
                          }
                          className="absolute right-0 top-0 h-10 w-10 flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"
                        >
                          {showConfirmPassword ? (
                            <EyeSlash className="size-4" />
                          ) : (
                            <Eye className="size-4" />
                          )}
                        </button>
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </form>
            </Form>
          </div>
        )}

        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isBusy}
            onClick={() => handleClose(false)}
            className="text-xs font-semibold cursor-pointer"
          >
            Close
          </Button>
          {activeTab === "contact" ? (
            <Button
              type="submit"
              form="profile-contact-form"
              size="sm"
              disabled={isBusy}
              className="text-xs font-bold cursor-pointer"
            >
              {isContactSubmitting ? "Saving..." : "Save Contact"}
            </Button>
          ) : (
            <Button
              type="submit"
              form="profile-password-form"
              size="sm"
              disabled={isBusy}
              className="text-xs font-bold cursor-pointer"
            >
              {isPasswordSubmitting ? "Updating..." : "Update Password"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
