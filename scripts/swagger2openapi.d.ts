/** Nur der Teil von swagger2openapi, den scripts/api-generate.ts nutzt; das Paket bringt keine Typen mit */
declare module "swagger2openapi" {
  export function convertObj(
    swagger: unknown,
    options: { patch?: boolean; warnOnly?: boolean },
  ): Promise<{ openapi: unknown }>;
}
