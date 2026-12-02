/** Ports der E2E-Umgebung: Forgejo im Container und Verzweigt davor */
export const FORGEJO_PORT = Number(process.env.FORGEJO_PORT ?? 3001);
export const VERZWEIGT_PORT = Number(process.env.VERZWEIGT_PORT ?? 3100);
export const FORGEJO_URL = `http://localhost:${FORGEJO_PORT}`;
export const VERZWEIGT_URL = `http://localhost:${VERZWEIGT_PORT}`;
