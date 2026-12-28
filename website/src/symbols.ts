// Die Karten in overview.md nennen Symbole von Material (`:material-…:`). Dafür stehen die Linien-Symbole von lucide
// wie in der App; ein unbekannter Name bricht den Build ab.
import { CodeXml, GitPullRequest, LogIn, Network, Palette, Server, ShieldCheck, Users, Wrench } from "lucide-static";

export const symbols = {
  "material-account-group-outline": Users,
  "material-code-tags": CodeXml,
  "material-login": LogIn,
  "material-palette-outline": Palette,
  "material-server-outline": Server,
  "material-shield-check-outline": ShieldCheck,
  "material-sitemap-outline": Network,
  "material-source-pull": GitPullRequest,
  "material-wrench-outline": Wrench,
};
