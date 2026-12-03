/** Ports der E2E-Umgebung: Forgejo im Container und Verzweigt davor */
export const FORGEJO_PORT = Number(process.env.FORGEJO_PORT ?? 3001);
export const VERZWEIGT_PORT = Number(process.env.VERZWEIGT_PORT ?? 3100);
/** Ein zweiter Server mit THEME=speicherstadt, damit axe jedes mitgelieferte Theme prüft */
export const THEMED_PORT = Number(process.env.THEMED_PORT ?? VERZWEIGT_PORT + 1);
export const FORGEJO_URL = `http://localhost:${FORGEJO_PORT}`;
export const VERZWEIGT_URL = `http://localhost:${VERZWEIGT_PORT}`;
export const THEMED_URL = `http://localhost:${THEMED_PORT}`;
/** Ein dritter Server ohne OAuth2-App und ohne Render-Token: Seiten ohne Anmeldung, Markdown mit marked */
export const NO_LOGIN_PORT = Number(process.env.NO_LOGIN_PORT ?? VERZWEIGT_PORT + 2);
export const NO_LOGIN_URL = `http://localhost:${NO_LOGIN_PORT}`;
