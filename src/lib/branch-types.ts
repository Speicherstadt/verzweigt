/** Branches eines Repos und Review-Anfragen: Typen der Oberfläche und Gründe, aus denen Forgejo ablehnt */

export type BranchRow = {
  name: string;
  /** Spitze des Branches und ihr Commit, für die Zeile der Liste */
  sha: string;
  message: string;
  author: string;
  date: string;
  isDefault: boolean;
  /** Eine Regel des Branch-Schutzes trifft den Branch (`protected` in ToBranch, services/convert/convert.go) */
  protected: boolean;
};

export type BranchList = { items: BranchRow[]; total: number; page: number; limit: number };

export type BranchFailure =
  | "exists"
  | "ref_not_found"
  | "name_invalid"
  | "default"
  | "protected"
  | "mirror"
  | "archived"
  | "forbidden"
  | "not_found"
  | "unknown";

export type BranchResult = { ok: true } | { ok: false; reason: BranchFailure };

export type ReviewRequestFailure = "not_valid" | "closed" | "forbidden" | "not_found" | "unknown";

export type ReviewRequestResult = { ok: true } | { ok: false; reason: ReviewRequestFailure };
