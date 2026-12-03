import type { SettingsFailure } from "~/lib/settings-types.ts";
import { m } from "~/paraglide/messages.js";

/** Eigene Texte zu den Gründen, aus denen Forgejo eine Änderung ablehnt (settingsFailure in src/server/settings.ts) */
export const SETTINGS_FAILURE_TEXT: Record<SettingsFailure, () => string> = {
  forbidden: m.settings_failed_forbidden,
  not_found: m.settings_failed_not_found,
  name_taken: m.settings_failed_name_taken,
  name_invalid: m.settings_failed_name_invalid,
  private_forced: m.settings_failed_private_forced,
  mirror: m.settings_failed_mirror,
  archived: m.settings_failed_archived,
  user_not_found: m.settings_failed_user_not_found,
  team_not_found: m.settings_failed_team_not_found,
  key_invalid: m.settings_failed_key_invalid,
  key_exists: m.settings_failed_key_exists,
  key_title_taken: m.settings_failed_key_title_taken,
  rule_exists: m.settings_failed_rule_exists,
  transfer_pending: m.settings_failed_transfer_pending,
  blocked: m.settings_failed_blocked,
  url_invalid: m.settings_failed_url_invalid,
  address_blocked: m.settings_failed_address_blocked,
  interval_invalid: m.settings_failed_interval_invalid,
  email_taken: m.settings_failed_email_taken,
  email_invalid: m.settings_failed_email_invalid,
  gpg_key_invalid: m.settings_failed_gpg_key_invalid,
  gpg_email_missing: m.settings_failed_gpg_email_missing,
  signature_invalid: m.settings_failed_signature_invalid,
  image_invalid: m.settings_failed_image_invalid,
  last_owner: m.settings_failed_last_owner,
  invalid: m.settings_failed_invalid,
  unknown: m.settings_failed_unknown,
};
