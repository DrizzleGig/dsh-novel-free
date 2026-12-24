/**
 * Typert remote contract for the free sidebar.
 * Mirrored in client.js — keep both copies in sync.
 */

const scalar = (validate) => ({
  parse(value) {
    validate(value);
    return value;
  },
  safeParse(value) {
    try {
      validate(value);
      return { success: true, data: value };
    } catch (error) {
      return { success: false, error };
    }
  },
});

const sessionIdSchema = scalar((value) => {
  if (typeof value !== "string" || value.length === 0) throw new Error("sessionId must be a non-empty string");
});
const jsonObjectSchema = scalar((value) => {
  if (value === null || typeof value !== "object" || Array.isArray(value)) throw new Error("options must be a JSON object");
});
const resultSchema = scalar((value) => {
  if (value === null || typeof value !== "object") throw new Error("result must be a JSON object");
});

const codec = (typeSymbol, schema) => ({ mode: "strict", typeSymbol, create: () => schema });
const param = (name, schema) => ({ name, wire: name, source: "json", codec: codec(name, schema) });
const invocation = (method, params = []) => ({
  id: `dsh-novel-free#freePanel/${method}`,
  namespace: "freePanel",
  service: "freePanel",
  method,
  invocation: { kind: "direct" },
  parameters: [param("sessionId", sessionIdSchema), ...params],
  result: codec("FreeResult", resultSchema),
});

export const DESCRIPTORS = [
  invocation("bootstrap"),
  invocation("search", [param("options", jsonObjectSchema)]),
  invocation("startSearch", [param("options", jsonObjectSchema)]),
  invocation("startImport", [param("options", jsonObjectSchema)]),
  invocation("searchStatus", [param("options", jsonObjectSchema)]),
  invocation("cancelSearch", [param("options", jsonObjectSchema)]),
  invocation("importUrls", [param("options", jsonObjectSchema)]),
  invocation("platforms", [param("options", jsonObjectSchema)]),
  invocation("recheck", [param("options", jsonObjectSchema)]),
  invocation("blocklist", [param("options", jsonObjectSchema)]),
  invocation("history", [param("options", jsonObjectSchema)]),
  invocation("references", [param("options", jsonObjectSchema)]),
  invocation("exportLinks", [param("options", jsonObjectSchema)]),
  invocation("saveSettings", [param("options", jsonObjectSchema)]),
];
